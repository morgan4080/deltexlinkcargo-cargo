-- Apply as the database administrator after Strapi has created its user tables.
CREATE TABLE IF NOT EXISTS freight.staff_access (
 account text PRIMARY KEY, role text NOT NULL CHECK(role IN ('administrator','operations','pricing','warehouse','support','auditor','pending'))
);
CREATE TABLE IF NOT EXISTS freight.audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), happened timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor text NOT NULL, role text NOT NULL, action text NOT NULL, entity text NOT NULL,
 details jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS audit_time ON freight.audit(happened DESC);
CREATE TABLE IF NOT EXISTS freight.mail (
 id text PRIMARY KEY, created timestamptz NOT NULL DEFAULT clock_timestamp(),
 recipient text NOT NULL, kind text NOT NULL, payload jsonb NOT NULL,
 attempts integer NOT NULL DEFAULT 0, available timestamptz NOT NULL DEFAULT now(),
 sent timestamptz, failure text
);
CREATE INDEX IF NOT EXISTS mail_ready ON freight.mail(available) WHERE sent IS NULL;
ALTER TABLE freight.mail ADD COLUMN IF NOT EXISTS suppressed boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS freight.profiles (
 account text PRIMARY KEY, display_name text NOT NULL DEFAULT '', company text NOT NULL DEFAULT '',
 job_title text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '',
 email_consent text, whatsapp boolean NOT NULL DEFAULT false, sms boolean NOT NULL DEFAULT false,
 version integer NOT NULL DEFAULT 1, updated timestamptz NOT NULL DEFAULT now(),
 CHECK (phone ~ '^[+][1-9][0-9]{7,14}$' OR (phone='' AND NOT whatsapp AND NOT sms))
);
ALTER TABLE freight.profiles ADD COLUMN IF NOT EXISTS signup_site text;
GRANT SELECT,INSERT,UPDATE ON freight.profiles TO deltex_freight_app;
CREATE OR REPLACE VIEW freight.identities WITH (security_barrier=true) AS
 SELECT u.document_id AS account,u.username,u.email,r.type AS kind
 FROM public.up_users u JOIN public.up_users_role_lnk l ON l.user_id=u.id
 JOIN public.up_roles r ON r.id=l.role_id
 WHERE u.confirmed AND NOT u.blocked AND r.type IN ('staff','authenticated');

REVOKE ALL ON freight.audit,freight.identities,freight.staff_access,freight.mail FROM deltex_freight_app;
GRANT SELECT ON freight.identities TO deltex_freight_app;
GRANT SELECT,INSERT ON freight.audit TO deltex_freight_app;
GRANT SELECT,INSERT,UPDATE ON freight.staff_access,freight.mail TO deltex_freight_app;
GRANT USAGE ON SCHEMA freight TO :"cms_user";
GRANT SELECT ON freight.staff_access TO :"cms_user";

-- Check the final role at commit, including when a pending user is confirmed later.
CREATE OR REPLACE FUNCTION freight.account_ready() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid integer; person record;
BEGIN
 IF TG_TABLE_NAME='up_users' THEN uid=NEW.id; ELSE uid=NEW.user_id; END IF;
 SELECT i.* INTO person FROM freight.identities i JOIN public.up_users u ON i.account=u.document_id WHERE u.id=uid;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF person.kind='authenticated' THEN
   INSERT INTO freight.mail(id,recipient,kind,payload)
   VALUES('welcome:'||person.account,person.email,'Welcome',jsonb_build_object('name',person.username,'account',person.account,
       'site',(SELECT site FROM freight.email_challenges WHERE email=lower(person.email) AND purpose='signup' AND digest='' AND issued>now()-interval '10 minutes')))
   ON CONFLICT DO NOTHING;
   IF FOUND THEN
     INSERT INTO freight.audit(actor,role,action,entity) VALUES('Strapi','system','Customer account activated',person.account);
   END IF;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION freight.account_ready() FROM PUBLIC;
DROP TRIGGER IF EXISTS deltex_account ON public.up_users;
CREATE CONSTRAINT TRIGGER deltex_account AFTER INSERT OR UPDATE OF confirmed,blocked ON public.up_users
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION freight.account_ready();
DROP TRIGGER IF EXISTS deltex_membership ON public.up_users_role_lnk;
CREATE CONSTRAINT TRIGGER deltex_membership AFTER INSERT OR UPDATE ON public.up_users_role_lnk
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION freight.account_ready();

-- A removed or disabled staff identity must not inherit its old privileges on return.
CREATE OR REPLACE FUNCTION freight.review_access() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE identity_key text;
BEGIN
 IF TG_TABLE_NAME='up_users' THEN identity_key:=OLD.document_id;
 ELSE SELECT document_id INTO identity_key FROM public.up_users WHERE id=OLD.user_id; END IF;
 IF NOT EXISTS (SELECT FROM freight.identities WHERE account=identity_key AND kind='staff') THEN
   UPDATE freight.staff_access SET role='pending' WHERE account=identity_key AND role<>'pending';
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION freight.review_access() FROM PUBLIC;
DROP TRIGGER IF EXISTS deltex_review_user ON public.up_users;
CREATE CONSTRAINT TRIGGER deltex_review_user AFTER UPDATE OR DELETE ON public.up_users
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION freight.review_access();
DROP TRIGGER IF EXISTS deltex_review_member ON public.up_users_role_lnk;
CREATE CONSTRAINT TRIGGER deltex_review_member AFTER UPDATE OR DELETE ON public.up_users_role_lnk
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION freight.review_access();

-- Record only operational changes. Never copy passwords, guest codes or request bodies.
CREATE OR REPLACE FUNCTION freight.log_change() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE
 who text := coalesce(nullif(current_setting('deltex.actor',true),''),session_user);
 scope text := coalesce(nullif(current_setting('deltex.role',true),''),'system');
 title text; target text; changes jsonb; recipient_email text; event jsonb; msg jsonb;
BEGIN
 IF TG_TABLE_NAME='quotes' THEN
   target:=NEW.ref;
   event:=NEW.data->'history'->-1;
   title:=event->>'title';
   IF TG_OP='UPDATE' AND OLD.owner IS DISTINCT FROM NEW.owner THEN title:='Request linked'; END IF;
   IF title='Booked' THEN title:='Quote confirmed'; END IF;
   changes:=jsonb_build_object('previous',OLD.data->>'status','status',NEW.data->>'status','version',NEW.version,
     'mode',NEW.data#>>'{cargo,mode}','total',NEW.data#>'{offer,total}','currency',coalesce(NEW.data#>>'{offer,currency}',NEW.data#>>'{offer,calculation,currency}'),'step',event->'step');
   SELECT i.email INTO recipient_email FROM freight.identities i JOIN freight.profiles p USING(account)
     WHERE i.account=NEW.owner AND i.kind='authenticated' AND p.email_consent=i.email;
   IF NEW.owner IS NULL THEN recipient_email:=NEW.data->>'email'; END IF;
   IF recipient_email IS NOT NULL AND NEW.ref NOT LIKE 'DEMO-%' THEN
     msg:=jsonb_build_object('ref',NEW.ref,'site',NEW.data->>'site','account',NEW.owner,'mode',NEW.data#>>'{cargo,mode}',
       'origin',NEW.data#>>'{cargo,origin}','destination',NEW.data#>>'{cargo,destination}',
       'total',NEW.data#>'{offer,total}','currency',coalesce(NEW.data#>>'{offer,currency}',NEW.data#>>'{offer,calculation,currency}'),'transit',NEW.data#>>'{offer,transit}',
       'number',NEW.data#>>'{tracking,number}','station',event->>'station','at',event->>'at');
     INSERT INTO freight.mail(id,recipient,kind,payload) VALUES(NEW.ref||':'||NEW.version,recipient_email,title,msg);
   END IF;
 ELSIF TG_TABLE_NAME='profiles' THEN
   title:='Account preferences saved'; target:=NEW.account;
   changes:=jsonb_build_object('email',NEW.email_consent IS NOT NULL,'whatsapp',NEW.whatsapp,
      'sms',NEW.sms,'version',NEW.version,'phoneChanged',coalesce(OLD.phone,'')<>NEW.phone);
   UPDATE freight.mail SET suppressed=true WHERE sent IS NULL AND NOT suppressed AND kind NOT IN ('Welcome','Password changed')
     AND payload->>'account'=NEW.account AND recipient IS DISTINCT FROM NEW.email_consent;
 ELSIF TG_TABLE_NAME='staff_access' THEN
   title:='Staff access changed'; target:=NEW.account;
   changes:=jsonb_build_object('previous',OLD.role,'assigned',NEW.role,'reason',current_setting('deltex.reason',true));
 ELSIF TG_TABLE_NAME='rates' THEN
   title:=CASE WHEN TG_OP='INSERT' THEN 'Route rate added' ELSE 'Route rate revised' END;
   target:=NEW.id;
   changes:=jsonb_build_object('mode',NEW.mode,'origin',NEW.origin,'destination',NEW.destination,'previous',OLD.price-'revision','new',NEW.price-'revision');
 ELSE
   title:=CASE WHEN TG_OP='INSERT' THEN 'Warehouse added' WHEN NEW.active THEN 'Warehouse activated' ELSE 'Warehouse deactivated' END;
   target:=NEW.id;
   changes:=jsonb_build_object('name',NEW.name,'market',NEW.market,'active',NEW.active);
 END IF;
 INSERT INTO freight.audit(actor,role,action,entity,details) VALUES(who,scope,title,target,jsonb_strip_nulls(changes));
 RETURN NULL;
END $$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['quotes','warehouses','rates','staff_access','profiles'] LOOP
   EXECUTE format('DROP TRIGGER IF EXISTS freight_change ON freight.%I',t);
   EXECUTE format('CREATE TRIGGER freight_change AFTER INSERT OR UPDATE ON freight.%I FOR EACH ROW EXECUTE FUNCTION freight.log_change()',t);
 END LOOP;
END $$;

-- Deltex Link Cargo commerce. Preserve previously issued offers and rate edits.
ALTER TABLE freight.warehouses ADD COLUMN IF NOT EXISTS allowed_modes text[] NOT NULL DEFAULT ARRAY['Air','Sea'];
CREATE TABLE IF NOT EXISTS freight.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), data jsonb NOT NULL,
 active boolean NOT NULL DEFAULT false, stock integer NOT NULL CHECK(stock>=0), version int NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS freight.payment_methods (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), data jsonb NOT NULL,
 active boolean NOT NULL DEFAULT false, version int NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS freight.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner text NOT NULL, data jsonb NOT NULL,
 version int NOT NULL DEFAULT 1,updated timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_owner ON freight.orders(owner,updated DESC);
GRANT SELECT, INSERT, UPDATE ON freight.products,freight.orders,freight.payment_methods TO deltex_freight_app;
CREATE OR REPLACE FUNCTION freight.commerce_change() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO freight.audit(actor,role,action,entity,details)
 VALUES(coalesce(nullif(current_setting('deltex.actor',true),''),session_user),
 coalesce(nullif(current_setting('deltex.role',true),''),'system'),
 CASE TG_TABLE_NAME WHEN 'orders' THEN 'Order · '||(NEW.data->>'status') WHEN 'products' THEN 'Product updated' ELSE 'Payment method updated' END,
 NEW.id,jsonb_strip_nulls(jsonb_build_object('version',NEW.version,'active',to_jsonb(NEW)->'active','currency',NEW.data->>'currency','stock',to_jsonb(NEW)->'stock')));
 RETURN NULL;
END $$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['products','payment_methods','orders'] LOOP
 EXECUTE format('DROP TRIGGER IF EXISTS commerce_change ON freight.%I',t);
 EXECUTE format('CREATE TRIGGER commerce_change AFTER INSERT OR UPDATE ON freight.%I FOR EACH ROW EXECUTE FUNCTION freight.commerce_change()',t);
 END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS freight.product_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), content bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON freight.product_photos TO deltex_freight_app;

-- KES is the fixed settlement reference, 1 KES = 1 KES.
CREATE TABLE IF NOT EXISTS freight.fx (
 currency text PRIMARY KEY CHECK(currency ~ '^[A-Z]{3}$' AND currency <> 'KES'),
 rate numeric(18,8) NOT NULL CHECK(rate>0),
 effective date NOT NULL,
 version uuid NOT NULL DEFAULT gen_random_uuid()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON freight.fx TO deltex_freight_app;
CREATE OR REPLACE FUNCTION freight.fx_change() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO freight.audit(actor,role,action,entity,details)
 VALUES(coalesce(nullif(current_setting('deltex.actor',true),''),session_user),
 coalesce(nullif(current_setting('deltex.role',true),''),'system'),
 'FX '||TG_OP,coalesce(NEW.currency,OLD.currency),
 jsonb_build_object('previous',OLD.rate,'rate',NEW.rate,'effective',NEW.effective));
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fx_change ON freight.fx;
CREATE TRIGGER fx_change AFTER INSERT OR UPDATE OR DELETE ON freight.fx FOR EACH ROW EXECUTE FUNCTION freight.fx_change();

-- Verification codes are stored as keyed digests, never in the mail queue.
CREATE TABLE IF NOT EXISTS freight.email_challenges (
 email text PRIMARY KEY, purpose text NOT NULL, digest text NOT NULL,
 issued timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0,
 window_start timestamptz NOT NULL DEFAULT now(), sends integer NOT NULL DEFAULT 1
);
ALTER TABLE freight.email_challenges ADD COLUMN IF NOT EXISTS site text;
GRANT SELECT,INSERT,UPDATE,DELETE ON freight.email_challenges TO deltex_freight_app;
CREATE TABLE IF NOT EXISTS freight.password_changes(account text PRIMARY KEY, changed timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON freight.password_changes TO deltex_freight_app;

CREATE TABLE IF NOT EXISTS freight.invoices (
  serial bigint GENERATED ALWAYS AS IDENTITY (START WITH 1800000000) PRIMARY KEY,
  request_id uuid UNIQUE NOT NULL,
  issued timestamptz NOT NULL DEFAULT now(),
  author text NOT NULL,
  data jsonb NOT NULL,
  total_cents bigint NOT NULL CHECK(total_cents > 0),
  pdf bytea NOT NULL
);
GRANT SELECT,INSERT ON freight.invoices TO deltex_freight_app;
GRANT USAGE ON SEQUENCE freight.invoices_serial_seq TO deltex_freight_app;
CREATE UNIQUE INDEX IF NOT EXISTS invoice_amount ON freight.invoices(serial,total_cents);
CREATE TABLE IF NOT EXISTS freight.invoice_payments (
 serial bigint PRIMARY KEY,
 total_cents bigint NOT NULL,
 FOREIGN KEY(serial,total_cents) REFERENCES freight.invoices(serial,total_cents),
 method text NOT NULL CHECK(method IN ('M-PESA','Bank transfer','Cash','Other')),
 reference text NOT NULL CHECK(length(trim(reference)) BETWEEN 3 AND 80),
 recorded timestamptz NOT NULL DEFAULT now(),
 actor text NOT NULL, pdf bytea NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS invoice_reference ON freight.invoice_payments(upper(trim(reference)));
GRANT SELECT,INSERT ON freight.invoice_payments TO deltex_freight_app;
CREATE INDEX IF NOT EXISTS invoice_mail_history ON freight.mail ((payload->>'invoice'),created DESC) WHERE kind='Invoice';
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_order_reference
 ON freight.orders (upper(trim(data#>>'{receipt,reference}')))
 WHERE data#>>'{receipt,clearedCents}' IS NOT NULL;

-- Shared FX schedule and customer privacy controls.
CREATE TABLE IF NOT EXISTS freight.fx_schedule (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 next_run timestamptz NOT NULL DEFAULT now(),
 last_success timestamptz, last_attempt timestamptz, failure text
);
INSERT INTO freight.fx_schedule(singleton) VALUES(true) ON CONFLICT DO NOTHING;
GRANT SELECT,UPDATE ON freight.fx_schedule TO deltex_freight_app;

CREATE TABLE IF NOT EXISTS freight.mail_activity (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), happened timestamptz DEFAULT now() NOT NULL,
 category text NOT NULL, outcome text NOT NULL CHECK(outcome IN ('Accepted','Failed','Partial'))
);
CREATE INDEX IF NOT EXISTS activity_time ON freight.mail_activity(happened DESC);
GRANT SELECT,INSERT ON freight.mail_activity TO deltex_freight_app;

CREATE TABLE IF NOT EXISTS freight.erasure_requests (
 account text PRIMARY KEY, requested timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,DELETE ON freight.erasure_requests TO deltex_freight_app;

CREATE OR REPLACE FUNCTION freight.customer_shipments(target text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF to_regclass('public.shipments_customer_lnk') IS NULL THEN RETURN '[]'::jsonb; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('reference',s.reference,'origin',s.origin,'destination',s.destination,'status',s.status,'expectedDelivery',s.expected_delivery,'created',s.created_at,'updated',s.updated_at)),'[]'::jsonb)
 FROM public.shipments s JOIN public.shipments_customer_lnk l ON l.shipment_id=s.id
 JOIN public.up_users u ON l.user_id=u.id WHERE u.document_id=target);
END $$;
REVOKE ALL ON FUNCTION freight.customer_shipments(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION freight.customer_shipments(text) TO deltex_freight_app;

CREATE OR REPLACE FUNCTION freight.erase_customer(target text, verified_email text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid int;
BEGIN
 SELECT u.id INTO STRICT uid FROM public.up_users u JOIN freight.identities i ON i.account=u.document_id
 WHERE i.account=target AND i.kind='authenticated' AND i.email=verified_email
 AND NOT EXISTS(SELECT 1 FROM freight.staff_access WHERE account=target)
 AND NOT EXISTS(SELECT 1 FROM freight.identities WHERE account=target AND kind='staff') FOR UPDATE OF u;
 IF EXISTS(SELECT 1 FROM freight.orders WHERE owner=target AND data->>'status' NOT IN ('Cancelled','Delivered'))
 OR EXISTS(SELECT 1 FROM freight.quotes WHERE owner=target AND data->>'status' NOT IN ('Completed','Cancelled','Declined'))
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(freight.customer_shipments(target)) s WHERE s->>'status'<>'Delivered') THEN
   INSERT INTO freight.erasure_requests(account) VALUES(target) ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO freight.audit(actor,role,action,entity) VALUES('Account holder','customer','Deletion review requested',target); END IF;
   RETURN 'review';
 END IF;
 DELETE FROM freight.erasure_requests WHERE account=target;
 DELETE FROM freight.profiles WHERE account=target;
 DELETE FROM freight.password_changes WHERE account=target;
 DELETE FROM freight.email_challenges WHERE email=lower(verified_email);
 DELETE FROM freight.mail WHERE payload->>'account'=target;
 DELETE FROM freight.orders WHERE owner=target AND data->>'status'='Cancelled' AND NOT (data ? 'receipt');
 DELETE FROM freight.quotes WHERE owner=target AND data->>'status' IN ('Cancelled','Declined');
 DELETE FROM public.up_users WHERE id=uid;
 INSERT INTO freight.audit(actor,role,action,entity) VALUES('Account holder','customer','Customer account deleted',target);
 RETURN 'deleted';
END $$;
REVOKE ALL ON FUNCTION freight.erase_customer(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION freight.erase_customer(text,text) TO deltex_freight_app;
