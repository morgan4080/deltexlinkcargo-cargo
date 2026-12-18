CREATE SCHEMA IF NOT EXISTS freight;
CREATE TABLE IF NOT EXISTS freight.warehouses(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL, name text NOT NULL, address text NOT NULL,
 active boolean NOT NULL DEFAULT true, UNIQUE(market,name)
);
CREATE TABLE IF NOT EXISTS freight.rates(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), origin uuid NOT NULL REFERENCES freight.warehouses,
 destination uuid NOT NULL REFERENCES freight.warehouses, mode text NOT NULL, price jsonb NOT NULL,
 CHECK(origin <> destination), UNIQUE(origin,destination,mode)
);
CREATE TABLE IF NOT EXISTS freight.quotes(
 ref text PRIMARY KEY, owner text, claim_hash text UNIQUE, data jsonb NOT NULL,
 updated timestamptz NOT NULL DEFAULT now(), version integer NOT NULL DEFAULT 1,
 CHECK ((owner IS NULL) <> (claim_hash IS NULL))
);
CREATE INDEX IF NOT EXISTS by_owner ON freight.quotes(owner,updated DESC);
GRANT USAGE ON SCHEMA freight TO deltex_freight_app;
GRANT SELECT, INSERT, UPDATE ON freight.warehouses, freight.rates, freight.quotes TO deltex_freight_app;
