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
      market: "China",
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
    const { saveCommerce } = require("../src/lib/commerce-store.ts");
    const {
      calculate,
      tariff,
      requestSchema,
    } = require("../src/lib/freight.ts");
    const submit = (actor, action, fields = {}) => {
      const f = new FormData();
      f.set("action", action);
      for (const [key, value] of Object.entries(fields)) f.set(key, value);
      return saveCommerce(actor, f);
    };
    const { settleKes } = require("../src/lib/pricing-store.ts");
    assert.deepEqual(await settleKes(db(), 66000, "KES"), {
      total: 66000,
      currency: "KES",
    });
    const fxFields = { currency: "GBP", effective: "2026-01-01", rate: 169.64 };
    await assert.rejects(submit(c, "fx-create", fxFields));
    await assert.rejects(submit(o, "fx-create", fxFields));
    await submit(a, "fx-create", fxFields);
    const revision = async () =>
      (await db().query("SELECT version FROM freight.fx WHERE currency='GBP'"))
        .rows[0].version;
    const original = await revision();
    await submit(a, "fx-update", {
      ...fxFields,
      rate: 170,
      revision: original,
    });
    await assert.rejects(
      submit(a, "fx-delete", { currency: "GBP", revision: original }),
    );
    await submit(a, "fx-delete", {
      currency: "GBP",
      revision: await revision(),
    });
    const { converted, estimates } = require("../src/lib/pricing.ts");
    const { money } = require("../src/lib/freight.ts");
    assert.equal(converted(100, "GBP", "KES", [fxFields]), money(16964, "KES"));
    const goods = {
      name: "Tool set",
      kind: "Pallet",
      stock: 2,
      pack: 20,
      price: 50,
      purchasePrice: 32,
      purchaseBasis: "lot",
      image: "",
      description: "Sample",
      longDescription: "Product details",
      weight: 10,
      length: 100,
      width: 40,
      height: 50,
      active: "on",
    };
    const method = {
      name: "Test",
      provider: "test",
      kind: "Bank",
      account: "sample",
      instructions: "Test only",
      currency: "KES",
      active: "on",
    };
    const estimatesUK = estimates(
      goods,
      2,
      ["Air", "Sea"].map((mode) => ({
        mode,
        market: "United Kingdom",
        warehouse: "Hayes",
        basis: "kg",
        unit: mode === "Sea" ? 3 : 8,
        currency: "GBP",
        base: 0,
      })),
    );
    assert.deepEqual(
      estimatesUK.map((l) => l.total),
      [160, 260],
    );
    const sea = estimates({ ...goods, origin: "China" }, 2, [
      {
        mode: "Sea",
        market: "China",
        warehouse: "Yiwu",
        basis: "CBM",
        unit: 66000,
        currency: "KES",
        base: 0,
      },
    ]);
    assert.equal(sea[0].shipping, 26400);
    assert.equal(sea[0].total, undefined);
    await assert.rejects(submit(c, "product", goods));
    await assert.rejects(submit(o, "method", method));
    await submit(a, "method", method);
    await submit(a, "product", goods);
    const first = async (table) =>
      (await db().query("SELECT * FROM freight." + table + " LIMIT 1")).rows[0];
    const item = await first("products");
    const purchase = { id: item.id, version: 1, quantity: 2, mode: "Sea" };
    await assert.rejects(submit(c, "buy", { ...purchase, mode: "Road" }));
    await assert.rejects(submit(c, "buy", purchase), /GBP to KES rate/);
    await submit(a, "fx-create", fxFields);
    await submit(c, "buy", purchase);
    const { id, data: marketOrder } = await first("orders");
    assert.equal(
      new URL(marketOrder.items[0].url).searchParams.get("listing"),
      item.id,
    );
    assert.equal(marketOrder.product.subtotal, 100);
    assert.equal(marketOrder.currency, "KES");
    assert.equal(marketOrder.product.kes.total, 16964);
    assert.equal(marketOrder.product.kes.fx.rate, 169.64);
    assert(!JSON.stringify(marketOrder).includes("purchasePrice"));
    const action = (person, op, version, values) =>
      submit(person, op, { id, version, ...values });
    const offer = {
      total: 125,
      currency: "GBP",
      terms: "Total including freight",
    };
    await assert.rejects(action(c, "quote", 1, offer));
    await action(o, "quote", 1, offer);
    await submit(a, "fx-update", {
      ...fxFields,
      rate: 170,
      revision: await revision(),
    });
    const issued = (await first("orders")).data.offer;
    assert.equal(issued.total, 21205);
    assert.equal(issued.currency, "KES");
    assert.equal(issued.fx.rate, 169.64);
    await assert.rejects(action(d, "accept", 2));
    await action(c, "accept", 2);
    await assert.rejects(action(c, "accept", 2));
    assert.equal((await first("products")).stock, 0);
    const payment = await first("payment_methods");
    const receipt = { method: payment.id, reference: "sample" };
    await submit(a, "method", {
      ...method,
      id: payment.id,
      version: 1,
      currency: "GBP",
    });
    await assert.rejects(action(c, "payment", 3, receipt));
    await submit(a, "method", {
      ...method,
      id: payment.id,
      version: 2,
      active: "",
    });
    await assert.rejects(action(c, "payment", 3, receipt));
    await submit(a, "method", { ...method, id: payment.id, version: 3 });
    await action(c, "payment", 3, receipt);
    await assert.rejects(action(o, "next", 4));
    await action(a, "reject", 4, { note: "Check reference" });
    await action(c, "payment", 5, receipt);
    await action(a, "next", 6);
    for (let v = 7; v <= 10; v++)
      await action(o, "next", v, { note: "Test tracking" });
    assert.equal((await first("orders")).data.status, "Delivered");
    const single = {
      ...goods,
      name: "Lamp",
      kind: "Single",
      pack: 1,
      purchaseBasis: "item",
      price: 15,
      purchasePrice: 7,
    };
    await assert.rejects(
      submit(a, "product", { ...single, purchaseBasis: "lot" }),
    );
    await submit(a, "product", single);
    const singleId = (
      await db().query(
        "SELECT id FROM freight.products WHERE data->>'kind'='Single'",
      )
    ).rows[0].id;
    await submit(c, "buy", {
      ...purchase,
      mode: "Air",
      id: singleId,
      price: 1,
      url: "https://example.org/ignore",
    });
    const singleOrder = (
      await db().query(
        "SELECT data FROM freight.orders WHERE data#>>'{product,id}'=$1",
        [singleId],
      )
    ).rows[0].data;
    assert.equal(singleOrder.product.subtotal, 30);
    assert.equal(singleOrder.product.kes.goods, 5100);
    assert.equal(
      new URL(singleOrder.items[0].url).searchParams.get("listing"),
      singleId,
    );
    const source = {
      origin: "China",
      mode: "Air",
      currency: "USD",
      name: "Tools",
      quantity: 2,
      budget: 25,
      details: "Blue",
      notes: "Nairobi",
      url: "https://example.org/tools",
    };
    await assert.rejects(submit(c, "source", { ...source, origin: "Dubai" }));
    await assert.rejects(
      submit(c, "source", { ...source, url: "javascript:test" }),
    );
    await submit(c, "source", source);
    const cargo = {
      mode: "Sea",
      origin: "United Kingdom",
      destination: "Kenya",
      product: "Tools",
      weight: 10,
      mass: "kg",
      packages: [{ pieces: 2, size: [100, 100, 100], unit: "cm" }],
    };
    assert.equal(
      calculate(cargo, { ...tariff(cargo.origin, "Sea"), unit: 3, base: 0 })
        .total,
      30,
    );
    assert.equal(
      calculate(cargo, { ...tariff("China", "Sea"), unit: 66000, base: 0 })
        .total,
      132000,
    );
    const request = {
      cargo,
      email: "test@example.org",
      requestId: randomUUID(),
      body: "test",
    };
    requestSchema.parse(request);
    for (const changes of [
      { origin: "Dubai" },
      { destination: "China" },
      { mode: "Specialist" },
      { mode: "Road" },
    ])
      assert(
        !requestSchema.safeParse({
          ...request,
          cargo: { ...cargo, ...changes },
        }).success,
      );
    console.log(
      "Verified sourcing, payment permissions, currency checks, order lifecycle, stock, route validation and billing units",
    );
    await act(o, warehouse);
    await act(o, { ...warehouse, market: "Kenya", name: "Test two" });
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
            origin: "China",
            destination: "Kenya",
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
    await submit(a, "fx-create", {
      ...fxFields,
      currency: "USD",
      rate: 130.11,
    });
    await submit(a, "fx-create", { ...fxFields, currency: "CNY", rate: 19.52 });
    await submit(a, "product", {
      ...single,
      name: "China lamp",
      origin: "China",
    });
    const chinaId = (
      await db().query(
        "SELECT id FROM freight.products WHERE data->>'origin'='China'",
      )
    ).rows[0].id;
    await submit(c, "buy", { ...purchase, mode: "Air", id: chinaId });
    const chinaOrder = (
      await db().query(
        "SELECT data FROM freight.orders WHERE data#>>'{product,id}'=$1",
        [chinaId],
      )
    ).rows[0].data;
    assert.equal(chinaOrder.origin, "China");
    assert.equal(chinaOrder.product.kes.goods, 585.6);
    assert.equal(chinaOrder.product.kes.total, 11644.95);
    await act(o, {
      action: "offer",
      revision: rate.revision,
      terms: "Airport to airport",
      transit: "2 days",
      ref,
      version: 1,
    });
    const freightOffer = (await loadDesk(c)).quotes[0].offer;
    assert.equal(freightOffer.calculation.total, 637.5);
    assert.equal(freightOffer.total, 82945.13);
    assert.equal(freightOffer.currency, "KES");
    assert.equal(freightOffer.fx.currency, "USD");
    const sentQuote = (
      await db().query(
        "SELECT payload FROM freight.mail WHERE kind='Quote issued'",
      )
    ).rows[0].payload;
    assert.equal(sentQuote.currency, "KES");
    assert.equal(sentQuote.total, 82945.13);
    await submit(a, "method", { ...method, name: "M-PESA", kind: "Paybill" });
    await assert.rejects(act(d, { action: "confirm", ref, version: 2 }));
    await act(c, { action: "confirm", ref, version: 2 });
    assert.deepEqual((await loadDesk(c)).payments.map((m) => m.kind).sort(), [
      "Bank",
      "Paybill",
    ]);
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
