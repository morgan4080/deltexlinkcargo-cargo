import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const assert = require("node:assert/strict");
const pg = require("pg");
const { readFileSync } = require("fs");
const { randomUUID } = require("node:crypto");
const { loadDesk, change } = require("../src/lib/freight-store.ts");
const { dispatchBatch } = require("../src/lib/mail-worker.ts");
const { customerEmail, emailEvents } = require("../src/lib/customer-email.ts");
const { db, auditRows } = require("../src/lib/operations.ts");
const { getProfile, updateProfile } = require("../src/lib/profile.ts");
const name = "deltex_check_" + randomUUID().replaceAll("-", "");
assert.equal(process.env.NODE_ENV === "production", false);
const admin = new pg.Client({ host: "127.0.0.1", database: "postgres" });
const setup = new pg.Client({
  host: "127.0.0.1",
  database: name,
});
const url = new URL(process.env.FREIGHT_DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/deltex_cms");
assert.equal(url.username, "deltex_freight_app");
url.pathname = "/" + name;
process.env.FREIGHT_DATABASE_URL = url.href;
const user = (id, role = "staff") => ({
  accountId: id,
  username: id,
  role,
  shipments: [],
});
const act = (u, fields) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return change(u, f);
};
const a = user("alice"),
  o = user("ops"),
  c = user("buyer", "authenticated"),
  d = user("other", "authenticated");
(async () => {
  await admin.connect();
  await admin.query("CREATE DATABASE " + name);
  try {
    await setup.connect();
    await setup.query(
      "CREATE TABLE up_roles(id int,type text);CREATE TABLE up_users(id int,document_id text,username text,email text,blocked boolean,confirmed boolean);CREATE TABLE up_users_role_lnk(user_id int,role_id int);INSERT INTO up_roles VALUES(1,'authenticated'),(2,'staff')",
    );
    await setup.query(readFileSync("deploy/freight.sql", "utf8"));
    await setup.query(
      readFileSync("deploy/operations.sql", "utf8").replaceAll(
        ':"cms_user"',
        "deltex_cms",
      ),
    );
    await setup.query(
      "INSERT INTO up_users VALUES(1,'alice','alice','a@example.invalid',false,true),(2,'ops','ops','o@example.invalid',false,true),(3,'buyer','Buyer','b@example.invalid',false,true); INSERT INTO up_users_role_lnk VALUES(1,2),(2,2),(3,1);INSERT INTO freight.staff_access VALUES('alice','administrator')",
    );
    assert.equal((await loadDesk(o)).role, "pending");
    const warehouse = {
      action: "warehouse",
      name: "Test hub",
      market: "Kenya",
      address: "Airport road",
    };
    await assert.rejects(act(o, warehouse));
    await assert.rejects(act(c, warehouse));
    await assert.rejects(
      act(a, {
        action: "assign",
        account: "alice",
        role: "pending",
        reason: "test",
      }),
    );
    await act(a, {
      action: "assign",
      account: "ops",
      role: "auditor",
      reason: "test",
    });
    await assert.rejects(act(o, warehouse));
    await assert.rejects(
      auditRows(c, { query: "", role: "", from: "", to: "", page: 0 }),
    );
    await auditRows(o, {
      query: "access",
      role: "administrator",
      from: "2026-01-01",
      to: "2027-12-31",
      page: 0,
    }).then((rows) => assert.equal(rows.length, 1));
    await act(a, {
      action: "assign",
      account: "ops",
      role: "operations",
      reason: "test",
    });
    await act(o, warehouse);
    await act(o, { ...warehouse, name: "Test two" });
    const [u, v] = (await loadDesk(o)).warehouses;
    await act(o, {
      action: "rate",
      mode: "Air",
      origin: u.id,
      destination: v.id,
      unit: 4.25,
    });
    const rate = (await loadDesk(o)).rates[0];
    const initial = await getProfile(c);
    assert(!initial.emailUpdates && !initial.whatsapp && !initial.sms);
    assert((await updateProfile(c, { ...initial, sms: true })).error);
    assert(
      (await updateProfile(c, { ...initial, email: "someone@example.invalid" }))
        .error,
    );
    const consent = {
      ...initial,
      name: "QA customer",
      phone: "+1 202 555 0100",
      whatsapp: true,
      emailUpdates: true,
      sms: true,
    };
    const saved = await updateProfile(c, consent);
    assert.equal(saved.profile.phone, "+12025550100");
    assert.deepEqual(await getProfile(c), saved.profile);
    assert.equal((await getProfile(a)).name, "");
    assert((await updateProfile(c, initial)).error);
    const ref = "QA-ONLY";
    await db().query(
      "INSERT INTO freight.quotes(ref,owner,data) VALUES($1,$2,$3)",
      [
        ref,
        "buyer",
        {
          body: "private",
          email: "wrong@example.invalid",
          status: "Requested",
          cargo: {
            origin: "a<script>",
            destination: "b",
            mode: "Air",
            weight: 150,
            mass: "kg",
            packages: [{ unit: "cm", pieces: 7, size: [4, 5, 6] }],
          },
          history: [
            {
              at: new Date().toISOString(),
              title: "Request received",
              note: "",
            },
          ],
        },
      ],
    );
    assert.equal((await loadDesk(d)).quotes.length, 0);
    await act(o, {
      action: "offer",
      revision: rate.revision,
      terms: "Airport to airport",
      transit: "2 days",
      ref,
      version: 1,
    });
    assert.equal((await loadDesk(c)).quotes[0].offer.total, 637.5);
    await assert.rejects(act(d, { action: "confirm", ref, version: 2 }));
    await act(c, { action: "confirm", ref, version: 2 });
    for (let v = 3; v <= 9; v++)
      await act(o, {
        action: "advance",
        ref,
        version: v,
        number: "TEST",
        note: "Sample event",
      });
    assert.equal((await loadDesk(c)).quotes[0].status, "Completed");
    const sent = [];
    let count = 0;
    global.fetch = async (url, options) => {
      const msg = JSON.parse(options.body);
      assert.equal(msg.to[0], "b@example.invalid");
      assert(!msg.html.includes("<script>"));
      assert(msg.text.length > 50);
      if (!count++) throw Error("simulate failure");
      sent.push(msg.subject);
      return Response.json({ id: "capture-only" });
    };
    await dispatchBatch();
    await db().query(
      "UPDATE freight.mail SET available=now() WHERE sent IS NULL",
    );
    await dispatchBatch();
    assert.equal(sent.length, 11);
    for (const kind of emailEvents) {
      const m = customerEmail(
        { kind, payload: { account: "a", name: "<b>customer</b>" } },
        "https://test.invalid",
      );
      assert(!m.html.includes("<b>customer</b>"));
      assert(m.text.includes("https://test.invalid/portal"));
    }
    assert.equal(
      (
        await db().query(
          "select count(*) as n from freight.mail where sent is null",
        )
      ).rows[0].n,
      "0",
    );
    assert.equal(
      (
        await db().query(
          "select has_table_privilege('freight.audit','UPDATE') as can_edit",
        )
      ).rows[0].can_edit,
      false,
    );
    await db().query(
      "INSERT INTO freight.mail(id,recipient,kind,payload) VALUES('withdraw-test','b@example.invalid','Arrived',$1)",
      [{ account: "buyer" }],
    );
    const off = await updateProfile(c, {
      ...saved.profile,
      emailUpdates: false,
      sms: false,
    });
    assert(off.profile.whatsapp && !off.profile.sms);
    assert(
      (
        await db().query(
          "SELECT suppressed FROM freight.mail WHERE id='withdraw-test'",
        )
      ).rows[0].suppressed,
    );
    await db().query(
      "UPDATE freight.quotes SET version=version+1 WHERE ref=$1",
      [ref],
    );
    await dispatchBatch();
    assert.equal(sent.length, 11);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int AS n FROM freight.audit WHERE action='Account preferences saved' AND entity='buyer'",
        )
      ).rows[0].n,
      2,
    );
    await setup.query("UPDATE up_users SET blocked=true WHERE id=2");
    assert.equal((await loadDesk(o)).role, "pending");
    console.log(
      "Verified role changes, denied access, audit filters, full air lifecycle, retries, delivered captures",
      sent.length,
      "templates",
      emailEvents.length,
    );
  } finally {
    await db().end();
    await setup.end();
    await admin.query("DROP DATABASE " + name);
    await admin.end();
  }
})().catch((e) => {
  console.error(e.message, e.stack?.split("\n")[1]);
  process.exitCode = 1;
});
