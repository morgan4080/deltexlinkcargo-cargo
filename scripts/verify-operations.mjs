import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
Object.assign(process.env, {
  SMTP_HOST: "",
  PORTAL_ORIGIN: "https://deltexlinkcargo.com",
  ORDER_TO: "b@example.invalid",
  RESEND_API_KEY: "simulated",
  MAIL_FROM: "test@example.invalid",
  MAIL_DISABLED: "false",
});
const assert = require("node:assert/strict");
const pg = require("pg");
const { readFileSync } = require("fs");
const { randomUUID } = require("node:crypto");
const { siteFromHost, siteOrigin } = require("../src/lib/site.ts");
const uk = "deltexlinkcargo.co.uk",
  primary = "deltexlinkcargo.com";
assert.equal(siteFromHost("WWW.DELTEXLINKCARGO.CO.UK:443"), uk);
for (const bad of [
  "deltexlinkcargo.com.evil.invalid",
  "deltexlinkcargo.co.uk@evil.invalid",
  "evil.invalid",
  "deltexlinkcargo.co.uk,evil.invalid",
])
  assert.equal(siteOrigin(bad), "https://" + primary);
assert.equal(siteOrigin(undefined, uk), "https://" + uk);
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
      "INSERT INTO freight.email_challenges(email,purpose,digest,site) VALUES('b@example.invalid','signup','',$1)",
      [uk],
    );
    await setup.query(
      "INSERT INTO up_users VALUES(1,'alice','alice','a@example.invalid',false,true),(2,'ops','ops','o@example.invalid',false,true),(3,'buyer','Buyer','b@example.invalid',false,true); INSERT INTO up_users_role_lnk VALUES(1,2),(2,2),(3,1);INSERT INTO freight.staff_access VALUES('alice','administrator')",
    );
    assert.equal(
      (
        await db().query(
          "SELECT payload->>'site' AS site FROM freight.mail WHERE kind='Welcome'",
        )
      ).rows[0].site,
      uk,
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
    const submit = (actor, action, fields = {}, site = primary) => {
      const f = new FormData();
      if (action === "accept")
        f.set("termsVersion", require("../src/lib/commerce.ts").termsVersion);
      f.set("action", action);
      for (const [key, value] of Object.entries(fields)) f.set(key, value);
      return saveCommerce(actor, f, site);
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
    const {
      invoiceList,
      manageInvoice,
      issueInvoice,
      downloadInvoice,
    } = require("../src/lib/invoice-store.ts");
    const charge = {
      awb: "",
      destination: "Nairobi",
      pcs: "1",
      kg: "19",
      basis: "kg",
      price: "1416",
      description: "Air freight",
    };
    const draft = {
      requestId: randomUUID(),
      customer: "Test buyer",
      contact: "",
      address: "",
      rep: "",
      via: "Air",
      awb: "Test",
      terms: "",
      lines: [charge],
    };
    await assert.rejects(issueInvoice(o, draft), /Access denied/);
    await assert.rejects(invoiceList(c), /Access denied/);
    assert((await issueInvoice(a, { ...draft, lines: [] })).error);
    const [invoice, retry] = await Promise.all([
      issueInvoice(a, draft),
      issueInvoice(a, draft),
    ]);
    assert(invoice.serial);
    assert.equal(invoice.serial, retry.serial);
    const archived = await invoiceList(a);
    assert.equal(archived.length, 1);
    assert.equal(archived[0].total, "2690400");
    assert.equal(await downloadInvoice(c, invoice.serial), null);
    const pdf = await downloadInvoice(a, invoice.serial);
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    const { total } = require("../src/lib/invoice.ts");
    assert.equal(
      total([
        { ...charge, basis: "piece", pcs: "3", price: "1.25" },
        { ...charge, basis: "flat", price: "2.50" },
        { ...charge, kg: "0.50", price: "0.01" },
      ]),
      626,
    );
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
    assert.equal(issued.gbp.amount, 125);
    assert.equal(issued.total, 21205);
    assert.equal(issued.currency, "KES");
    assert.equal(issued.fx.rate, 169.64);
    await assert.rejects(action(d, "accept", 2));
    await assert.rejects(action(c, "accept", 2, { termsVersion: "" }), /terms/);
    await action(c, "accept", 2);
    await assert.rejects(action(c, "accept", 2));
    assert.equal((await first("products")).stock, 0);
    const payment = await first("payment_methods");
    const receipt = {
      method: payment.id,
      reference: "sample",
      ["methodVersion-" + payment.id]: 4,
    };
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
    await assert.rejects(action(a, "next", 6, { cleared: "21204.99" }));
    await action(a, "next", 6, { cleared: "21205" });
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
    const sourceId = (
      await db().query(
        "SELECT id FROM freight.orders WHERE data#>>'{items,0,name}'='Tools' AND data->'product' IS NULL",
      )
    ).rows[0].id;
    const sourcing = (person, op, version, values = {}) =>
      submit(person, op, { id: sourceId, version, ...values });
    await sourcing(o, "quote", 1, { ...offer, total: 17001, currency: "KES" });
    await sourcing(c, "accept", 2);
    const readSource = async () =>
      (
        await db().query(
          "SELECT data,version FROM freight.orders WHERE id=$1",
          [sourceId],
        )
      ).rows[0];
    assert.equal((await readSource()).data.offer.gbp.amount, 100.01);
    await db().query(
      "UPDATE freight.orders SET data=data #- '{offer,gbp}' WHERE id=$1",
      [sourceId],
    );
    const { upgradeOpenOffers } = require("../src/lib/pricing-store.ts");
    await upgradeOpenOffers();
    await upgradeOpenOffers();
    assert.equal((await readSource()).version, 4);
    assert.equal((await readSource()).data.offer.gbp.amount, 100.01);
    assert.equal((await readSource()).data.offer.total, 17001);
    const { seedUkTransfers: addBanks } = require("../src/lib/uk-transfers.ts");
    await addBanks();
    const banks = (
      await db().query(
        "SELECT id FROM freight.payment_methods WHERE data->>'currency'='GBP' ORDER BY id",
      )
    ).rows;
    const transfer = (i) => ({
      method: banks[i].id,
      ["methodVersion-" + banks[i].id]: 1,
      reference: "UK-ORDER-" + i,
    });
    await sourcing(c, "payment", 4, transfer(0));
    await assert.rejects(
      sourcing(a, "next", 5, { cleared: "17001" }),
      /exact cleared/,
    );
    await sourcing(a, "reject", 5, { note: "Check bank" });
    await sourcing(c, "payment", 6, transfer(1));
    await assert.rejects(
      sourcing(a, "next", 7, { cleared: "100" }),
      /exact cleared/,
    );
    await sourcing(a, "next", 7, { cleared: "100.01" });
    const paidSource = (await readSource()).data;
    assert.equal(paidSource.receipt.currency, "GBP");
    assert.equal(paidSource.receipt.clearedCents, 10001);
    assert.equal(paidSource.receipt.methodId, banks[1].id);
    assert.equal(paidSource.status, "Paid");
    assert(
      paidSource.history.some(
        (h) => h.note.includes("UK-ORDER-0") && h.note.includes("GBP"),
      ),
    );
    assert(paidSource.history.at(-1).note.includes("UK-ORDER-1"));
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
      calculate(cargo, { ...tariff(cargo.origin, "Sea"), unit: 2.5, base: 0 })
        .total,
      25,
    );
    assert.equal(
      calculate(
        { ...cargo, mode: "Air" },
        { ...tariff(cargo.origin, "Air"), unit: 7.99, base: 0 },
      ).total,
      79.9,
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
    const {
      warehouseAddress,
      publicLocations,
    } = require("../src/lib/locations.ts");
    const visible = "Unit 2 · Hayes\n+44 1234 567890";
    const record = {
      market: "United Kingdom",
      name: "Hub",
      address: warehouseAddress(visible, "Internal code"),
    };
    assert.deepEqual(publicLocations([record]), [
      { ...record, address: visible },
    ]);
    assert.equal(
      publicLocations([{ ...record, address: "Street · Internal code" }])[0]
        .address,
      "Street",
    );
    const editAddress = {
      action: "warehouse-address",
      id: u.id,
      previous: u.address,
      address: "New depot\nUnit 12",
    };
    await assert.rejects(act(c, editAddress));
    await assert.rejects(act(o, { ...editAddress, address: "  " }));
    await act(o, editAddress);
    await act(o, {
      ...editAddress,
      previous: editAddress.address.replace("\n", "\r\n"),
    });
    await assert.rejects(act(o, { ...editAddress, address: "Stale update" }));
    assert.equal(
      (await loadDesk(o)).warehouses.find((w) => w.id === u.id).address,
      editAddress.address,
    );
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
    await db().query(
      "UPDATE freight.profiles SET signup_site=$1 WHERE account='buyer'",
      [uk],
    );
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
    const catalogue = {
      variants: [
        { code: "a", label: "Lemon", retail: [100, 120], wholesale: [90, 110] },
        {
          code: "b",
          label: "Berry",
          retail: [150, 160],
          wholesale: [130, 140],
        },
      ],
    };
    const { quoteMix } = require("../src/lib/catalogue.ts");
    assert.equal(quoteMix(catalogue, { a: 20, b: 30 }, "Sea").total, 6500);
    assert.equal(quoteMix(catalogue, { a: 21, b: 30 }, "Air").total, 6510);
    assert.equal(
      quoteMix(
        { variants: [{ code: "a", wholesale: [10, 20] }] },
        { a: 50 },
        "Air",
      ),
      undefined,
    );
    assert.equal(quoteMix(catalogue, { a: -1, b: 52 }, "Air"), undefined);
    const catalogId = (
      await db().query(
        "INSERT INTO freight.products(data,active,stock) VALUES($1,true,0) RETURNING id",
        [{ name: "Mix", catalogue }],
      )
    ).rows[0].id;
    const mixBuy = {
      id: catalogId,
      version: 1,
      mode: "Air",
      quantity: 51,
      mix: JSON.stringify({ a: 21, b: 30 }),
      notes: "Nairobi",
    };
    await assert.rejects(submit(c, "buy", { ...mixBuy, quantity: 52 }));
    await assert.rejects(
      submit(c, "buy", { ...mixBuy, mix: JSON.stringify({ unknown: 51 }) }),
    );
    await submit(c, "buy", mixBuy, uk);
    const mixOrder = (
      await db().query(
        "SELECT id,data FROM freight.orders WHERE data#>>'{product,id}'=$1",
        [catalogId],
      )
    ).rows[0];
    assert.equal(mixOrder.data.product.kes.total, 6510);
    assert.equal(mixOrder.data.items.length, 2);
    assert.equal(new URL(mixOrder.data.items[0].url).hostname, uk);
    assert.equal(mixOrder.data.product.tier, "wholesale");
    assert.equal(
      new URL(mixOrder.data.items[1].url).searchParams.get("variant"),
      "b",
    );
    await submit(o, "quote", {
      id: mixOrder.id,
      version: 1,
      currency: "KES",
      total: 6510,
      terms: "Delivered",
    });
    await submit(c, "accept", { id: mixOrder.id, version: 2 });
    await submit(c, "payment", { id: mixOrder.id, version: 3, ...transfer(0) });
    await submit(a, "reject", {
      id: mixOrder.id,
      version: 4,
      note: "Check reference",
    });
    await submit(c, "payment", { id: mixOrder.id, version: 5, ...receipt });
    await assert.rejects(
      submit(a, "next", { id: mixOrder.id, version: 6, cleared: "6510" }),
      /already confirmed/,
    );
    await submit(a, "reject", {
      id: mixOrder.id,
      version: 6,
      note: "Duplicate reference",
    });
    await submit(c, "payment", {
      id: mixOrder.id,
      version: 7,
      ...receipt,
      reference: "new-payment",
    });
    await submit(a, "next", { id: mixOrder.id, version: 8, cleared: "6510" });
    const changes = {
      id: catalogId,
      version: 1,
      name: "Updated mix",
      category: "Drinks",
      manufacturer: "Maker",
      description: "A mixed case",
      longDescription: "Mix two flavours",
      active: "on",
      sale: "wholesale",
      moq: 12,
      wholesale0sea: 40,
      wholesale0air: 50,
      wholesale1sea: 44,
      wholesale1air: 52,
    };
    await assert.rejects(submit(c, "catalogue-edit", changes));
    await assert.rejects(submit(o, "catalogue-edit", changes));
    await submit(a, "catalogue-edit", changes);
    await assert.rejects(submit(a, "catalogue-edit", changes));
    await assert.rejects(
      submit(c, "buy", {
        ...mixBuy,
        version: 2,
        quantity: 11,
        mix: JSON.stringify({ a: 6, b: 5 }),
      }),
    );
    await submit(c, "buy", {
      ...mixBuy,
      version: 2,
      quantity: 12,
      mix: JSON.stringify({ a: 6, b: 6 }),
    });
    await submit(a, "catalogue-edit", {
      ...changes,
      version: 2,
      sale: "single",
      retail0sea: 50,
      retail0air: 60,
      retail1sea: 55,
      retail1air: 62,
    });
    const updatedCatalog = (
      await db().query("SELECT data FROM freight.products WHERE id=$1", [
        catalogId,
      ])
    ).rows[0].data.catalogue;
    assert.equal(quoteMix(updatedCatalog, { a: 55 }, "Sea").total, 2750);
    assert.deepEqual(
      (
        await db().query(
          "SELECT data FROM freight.orders WHERE data#>>'{product,id}'=$1",
          [catalogId],
        )
      ).rows
        .map((r) => r.data.product.kes.total)
        .sort((x, y) => x - y),
      [612, 6510],
    );
    assert.equal(
      (
        await db().query("SELECT stock FROM freight.products WHERE id=$1", [
          catalogId,
        ])
      ).rows[0].stock,
      0,
    );
    const [standard, advanced] = require("./aptamil.json");
    const { migrateAptamil } = require("../src/lib/aptamil-migration.ts");
    const advancedId = "579d7f89-dcae-50f3-8dfe-2802743a01ba";
    const old = structuredClone(advanced);
    delete old.catalogue.advancedRevision;
    old.catalogue.edited = true;
    old.price = 4000;
    old.catalogue.variants = old.catalogue.variants.slice(0, 1);
    old.catalogue.variants[0].air = 4000;
    await db().query(
      "INSERT INTO freight.products(id,data,active,stock) VALUES($1,$2,true,7)",
      [advancedId, old],
    );
    await migrateAptamil();
    const updatedMilk = async () =>
      (
        await db().query("SELECT * FROM freight.products WHERE id=$1", [
          advancedId,
        ])
      ).rows[0];
    for (const product of require("./kendamil.json")) {
      const { catalogue } = product;
      for (const v of catalogue.variants) {
        assert.equal(
          quoteMix(catalogue, { [v.code]: 1 }, "Air").total,
          product.price,
        );
        assert.equal(quoteMix(catalogue, { [v.code]: 0.5 }, "Air"), undefined);
        assert.equal(quoteMix(catalogue, { [v.code]: 1 }, "Sea"), undefined);
      }
    }
    const migrated = await updatedMilk();
    assert.deepEqual(
      migrated.data.catalogue.variants,
      advanced.catalogue.variants,
    );
    assert.equal(migrated.data.price, 4577.76);
    assert.equal(migrated.stock, 7);
    await db().query(
      "UPDATE freight.products SET active=false,data=jsonb_set(data,'{price}','4200') WHERE id=$1",
      [advancedId],
    );
    await migrateAptamil();
    assert.equal((await updatedMilk()).data.price, 4200);
    assert.equal((await updatedMilk()).active, false);
    assert.equal(
      quoteMix(standard.catalogue, { "5-4-1": 359 }, "Air"),
      undefined,
    );
    assert.equal(
      quoteMix(standard.catalogue, { "5-4-1": 360 }, "Sea"),
      undefined,
    );
    assert.equal(
      quoteMix(standard.catalogue, { "5-4-1": 200, "5-4-2": 160 }, "Air").total,
      972000,
    );
    assert.equal(
      quoteMix(advanced.catalogue, { "5-5-3": 6 }, "Air").total,
      27466.56,
    );
    for (const variant of advanced.catalogue.variants) {
      assert.equal(
        quoteMix(advanced.catalogue, { [variant.code]: 1 }, "Air").total,
        4577.76,
      );
      assert.equal(variant.casePrice, 27466.56);
      assert.equal(variant.gallery.length, 4);
      for (const path of variant.gallery)
        assert(readFileSync("public" + path).length);
    }
    assert.equal(
      quoteMix(
        advanced.catalogue,
        { "5-5-1": 2, "5-5-2": 2, "5-5-3": 2 },
        "Air",
      ).total,
      27466.56,
    );
    const pieces = [
      {
        code: "B127",
        quantity: 2,
        remaining: 2,
        label: "Buffet",
        finish: "White",
      },
      {
        code: "CA580",
        quantity: 1,
        remaining: 1,
        label: "Bookcase",
        finish: "White",
      },
    ];
    async function createFurniture(furniture, stock, boards = false) {
      const data = {
        name: "Fixture",
        pack: furniture === "parcel" ? 3 : 1,
        origin: "United Kingdom",
        catalogue: boards
          ? {
              stockType: furniture,
              lotId: "shower-boards",
              variants: pieces.map((p, i) => ({
                ...p,
                code: String(812003 + i),
              })),
            }
          : { furniture, variants: pieces },
      };
      return (
        await db().query(
          "INSERT INTO freight.products(data,stock,active) VALUES($1,$2,true) RETURNING id",
          [data, stock],
        )
      ).rows[0].id;
    }
    const lotId = await createFurniture("parcel", 1),
      pieceId = await createFurniture("piece", 3);
    const purchaseDetails = {
      version: 1,
      quantity: 1,
      mode: "Sea",
      notes: "Nairobi",
    };
    await assert.rejects(
      submit(c, "buy", {
        ...purchaseDetails,
        id: pieceId,
        variant: "B127",
        quantity: 3,
      }),
    );
    async function priced(id, variant) {
      await submit(c, "buy", { ...purchaseDetails, id, variant });
      const r = (
        await db().query(
          "SELECT id,data FROM freight.orders WHERE data#>>'{product,id}'=$1 ORDER BY updated DESC LIMIT 1",
          [id],
        )
      ).rows[0];
      assert.equal(r.data.product.subtotal, undefined);
      assert.equal(r.data.product.stockCode, variant);
      await submit(o, "quote", {
        id: r.id,
        version: 1,
        currency: "KES",
        total: 3600,
        terms: "Delivery included",
      });
      return { id: r.id, version: 2 };
    }
    const lotOffer = await priced(lotId, "PARCEL"),
      pieceOffer = await priced(pieceId, "B127"),
      otherOffer = await priced(pieceId, "CA580");
    const stockOf = async (id) =>
      (await db().query("SELECT stock FROM freight.products WHERE id=$1", [id]))
        .rows[0].stock;
    const boardLot = await createFurniture("parcel", 1, true),
      boardGroup = await createFurniture("piece", 3, true);
    const fullBoardOffer = await priced(boardLot, "PARCEL"),
      boardOffer = await priced(boardGroup, "812003");
    await submit(c, "accept", boardOffer);
    assert.equal(await stockOf(boardLot), 0);
    assert.equal(await stockOf(lotId), 1);
    assert.equal(await stockOf(pieceId), 3);
    await assert.rejects(submit(c, "accept", fullBoardOffer));
    await submit(c, "cancel", { id: boardOffer.id, version: 3 });
    await submit(c, "accept", fullBoardOffer);
    assert.equal(await stockOf(boardGroup), 0);
    assert.equal(await stockOf(pieceId), 3);
    await submit(c, "cancel", { id: fullBoardOffer.id, version: 3 });
    assert.equal(await stockOf(boardGroup), 3);
    await submit(c, "accept", pieceOffer);
    assert.equal(await stockOf(lotId), 0);
    await assert.rejects(submit(c, "accept", lotOffer));
    assert.equal(await stockOf(pieceId), 2);
    await submit(c, "cancel", { id: pieceOffer.id, version: 3 });
    await submit(c, "accept", lotOffer);
    assert.equal(await stockOf(pieceId), 0);
    await assert.rejects(submit(c, "accept", otherOffer));
    await submit(c, "cancel", { id: lotOffer.id, version: 3 });
    assert.equal(await stockOf(pieceId), 3);
    assert.equal(await stockOf(lotId), 1);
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
    const sent = [],
      captures = [];
    const ukRef = mixOrder.id.slice(0, 8).toUpperCase();
    const ukEvents = (
      await db().query(
        "SELECT payload->>'site' AS site FROM freight.mail WHERE payload->>'ref'=$1",
        [ukRef],
      )
    ).rows;
    assert(ukEvents.length >= 7 && ukEvents.every((e) => e.site === uk));

    let count = 0;
    global.fetch = async (url, options) => {
      const msg = JSON.parse(options.body);
      assert.equal(msg.to[0], "b@example.invalid");
      assert(!msg.html.includes("<script>"));
      assert(msg.text.length > 50);
      if (!count++) throw Error("simulate failure");
      sent.push(msg.subject);
      captures.push(msg);
      return Response.json({ id: "capture-only" });
    };
    await dispatchBatch();
    await db().query(
      "UPDATE freight.mail SET available=now() WHERE sent IS NULL",
    );
    await dispatchBatch();
    for (let i = 0; i < 5; i++) await dispatchBatch();
    assert(sent.some((s) => s.includes("Payment confirmed")));
    assert(sent.some((s) => s.includes("sourcing request")));
    const delivery = captures.filter((m) => m.subject.includes(ukRef));
    assert(
      delivery.length >= 7 &&
        delivery.every(
          (m) =>
            m.html.includes("https://" + uk + "/") &&
            m.text.includes("https://" + uk + "/"),
        ),
    );
    assert(
      captures.some((m) => m.text.includes("https://" + primary + "/orders")),
    );
    assert(captures.some((m) => m.text.includes("https://" + uk + "/account")));
    assert(captures.some((m) => m.text.includes("https://" + uk + "/login")));
    const deliveredCount = sent.length;
    assert(captures.some((m) => m.bcc?.includes("a@example.invalid")));
    assert(
      captures
        .filter((m) => m.bcc)
        .every((m) =>
          m.bcc.every((address) => address !== "b@example.invalid"),
        ),
    );
    assert.deepEqual(await downloadInvoice(a, invoice.serial), pdf);
    const paymentInput = {
      action: "payment",
      method: "M-PESA",
      reference: "TEST-123",
      amount: "26904.00",
    };
    const emailInput = {
      action: "email",
      recipient: "client@example.invalid",
      last: "",
    };
    const update = (input) => manageInvoice(a, invoice.serial, input, uk);
    await assert.rejects(manageInvoice(c, invoice.serial, emailInput));
    await assert.rejects(manageInvoice(o, invoice.serial, paymentInput));
    for (const amount of [
      "",
      "0",
      "26903.99",
      "26904.001",
      "26905",
      "2.6904e4",
    ]) {
      assert((await update({ ...paymentInput, amount })).error);
    }
    assert((await update({ ...emailInput, recipient: "invalid" })).error);
    assert((await update(emailInput)).message);
    assert((await update(emailInput)).error);
    const emails = [];
    global.fetch = async (_, opts) => {
      emails.push(JSON.parse(opts.body));
      return Response.json({ id: "captured" });
    };
    await dispatchBatch();
    assert.equal(emails.length, 1);
    assert.deepEqual(emails[0].to, [emailInput.recipient]);
    assert(!emails[0].bcc);
    assert(emails[0].html.includes("https://" + uk));
    assert.deepEqual(
      Buffer.from(emails[0].attachments[0].content, "base64"),
      pdf,
    );
    const attempts = await Promise.all([
      update(paymentInput),
      update(paymentInput),
    ]);
    assert.equal(attempts.filter((v) => v.message).length, 1);
    const [paid] = await invoiceList(a);
    assert(paid.paid && paid.mailStatus === "Sent");
    assert((await update({ ...emailInput, last: paid.mailId })).message);
    await dispatchBatch();
    const paidPdf = await downloadInvoice(a, invoice.serial);
    assert.notDeepEqual(paidPdf, pdf);
    assert.deepEqual(
      Buffer.from(emails[1].attachments[0].content, "base64"),
      paidPdf,
    );
    assert(emails[1].text.includes("Paid in full"));
    // Exercise the production SMTP path without contacting a relay.
    const nodemailer = require("nodemailer");
    const originalTransport = nodemailer.createTransport;
    const smtp = [];
    const { deliver } = require("../src/lib/mail.ts");
    try {
      process.env.SMTP_HOST = "test.invalid";
      process.env.SMTP_USER = "fixture";
      process.env.SMTP_KEY_FILE = "";
      process.env.SMTP_PASSWORD = "fixture";
      nodemailer.createTransport = (options) => {
        assert(options.requireTLS);
        const capture = originalTransport({
          streamTransport: true,
          buffer: true,
        });
        return {
          sendMail: async (message) => {
            smtp.push((await capture.sendMail(message)).message.toString());
            return { accepted: message.to };
          },
        };
      };
      await deliver(
        {
          to: ["client@example.invalid"],
          subject: "Invoice",
          text: "Invoice",
          attachments: [{ filename: "invoice.pdf", content: paidPdf }],
        },
        "fixture",
      );
      assert.match(smtp[0], /Content-Type: application\/pdf/i);
      assert.match(smtp[0], /Content-Disposition: attachment/i);
      assert(smtp[0].replace(/\s/g, "").includes(paidPdf.toString("base64")));
    } finally {
      nodemailer.createTransport = originalTransport;
      process.env.SMTP_HOST = "";
    }
    const another = await issueInvoice(a, {
      ...draft,
      requestId: randomUUID(),
    });
    assert((await manageInvoice(a, another.serial, paymentInput)).error);
    const { seedUkTransfers } = require("../src/lib/uk-transfers.ts");
    await seedUkTransfers();
    await seedUkTransfers();
    const gbpDraft = {
      ...draft,
      requestId: randomUUID(),
      currency: "GBP",
      exchangeRate: "162.125",
    };
    const { convertedCents } = require("../src/lib/invoice.ts");
    assert.equal(convertedCents(4, "162.125"), 649);
    for (const exchangeRate of ["", undefined, "0", "-1", "1.123456789"])
      assert((await issueInvoice(a, { ...gbpDraft, exchangeRate })).error);
    const gbp = await issueInvoice(a, gbpDraft);
    assert(gbp.serial);
    const entry = (await invoiceList(a)).find((r) => r.serial === gbp.serial);
    assert.equal(entry.currency, "GBP");
    assert.equal(entry.exchangeRate, "162.125");
    const bank = {
      ...paymentInput,
      method: "Bank transfer",
      reference: "UK-123",
    };
    assert(
      (await manageInvoice(a, gbp.serial, { ...bank, amount: "26903.99" }))
        .error,
    );
    assert(
      (await manageInvoice(a, gbp.serial, { ...bank, method: "M-PESA" })).error,
    );
    assert((await manageInvoice(a, gbp.serial, bank)).message);
    assert(deliveredCount > 11);
    assert(sent.some((s) => s.includes("Payment needs review")));
    const {
      requestCode,
      codeTiming,
      finishAccess,
    } = require("../src/lib/customer-access.ts");
    process.env.ACCOUNT_BRIDGE_SECRET = randomUUID();
    let captured;
    global.fetch = async (url, opts) => {
      assert.equal(url, "https://api.resend.com/emails");
      const body = JSON.parse(opts.body);
      captured = body.text.match(/Verification code: (\d{6})/)[1];
      assert(body.html.includes(captured));
      assert(!body.subject.includes(captured));
      return Response.json({ id: "captured" });
    };
    const address = "otp@example.invalid";
    assert(await requestCode(address, "signup", uk));
    assert.equal(
      (
        await db().query(
          "SELECT site FROM freight.email_challenges WHERE email=$1",
          [address],
        )
      ).rows[0].site,
      uk,
    );
    assert(!(await requestCode(address, "signup")));
    const attempt = (purpose, code) =>
      finishAccess(
        address,
        purpose,
        code,
        "not-a-real-password",
        "Test",
        false,
      );
    assert.match(await attempt("reset", captured), /No active code/);
    assert((await codeTiming(address, "signup")).expiresAt > Date.now());
    for (let n = 0; n < 5; n++)
      assert.match(await attempt("signup", "000000"), /incorrect/);
    assert.match(await attempt("signup", captured), /incorrect/);
    await db().query(
      "UPDATE freight.email_challenges SET issued=now()-interval '11 minutes',attempts=0",
    );
    assert.match(await attempt("signup", captured), /expired/);
    const oldCode = captured;
    assert(await requestCode(address, "signup", uk));
    if (oldCode !== captured)
      assert.match(await attempt("signup", oldCode), /incorrect/);
    global.fetch = async (url, opts) => {
      assert(url.endsWith("/api/customer-access"));
      assert.equal(JSON.parse(opts.body).email, address);
      return Response.json({ account: "verified-test" });
    };
    assert.equal(await attempt("signup", captured), "");
    assert.match(await attempt("signup", captured), /No active code/);
    for (const kind of emailEvents) {
      const m = customerEmail(
        { kind, payload: { account: "a", name: "<b>customer</b>" } },
        "https://test.invalid",
      );
      assert(!m.html.includes("<b>customer</b>"));
      assert(m.text.includes("https://test.invalid/"));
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
    assert.equal(sent.length, deliveredCount);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int AS n FROM freight.audit WHERE action='Account preferences saved' AND entity='buyer' AND actor='buyer'",
        )
      ).rows[0].n,
      2,
    );
    const { customerData } = require("../src/lib/privacy.ts");
    await assert.rejects(customerData(a, "a@example.invalid", true));
    await assert.rejects(customerData(c, "o@example.invalid", true));
    const exported = (await customerData(c, "b@example.invalid")).data;
    assert(exported.orders.length > 0 && exported.user.account === "buyer");
    assert(!JSON.stringify(exported).includes("claim_hash"));
    await setup.query(
      "INSERT INTO up_users VALUES(9,'erasure','eraser','remove@example.invalid',false,true);INSERT INTO up_users_role_lnk VALUES(9,1);INSERT INTO freight.profiles(account) VALUES('erasure');INSERT INTO freight.orders(owner,data) VALUES ('erasure','{\"status\":\"Requested\"}')",
    );
    const erase = () =>
      customerData(
        user("erasure", "authenticated"),
        "remove@example.invalid",
        true,
      );
    assert((await erase()).review);
    await setup.query(
      "UPDATE freight.orders SET data='{\"status\":\"Cancelled\"}' WHERE owner='erasure'",
    );
    assert((await erase()).deleted);
    for (const table of ["profiles", "erasure_requests", "identities"])
      assert.equal(
        (
          await db().query(
            "SELECT 1 FROM freight." + table + " WHERE account='erasure'",
          )
        ).rowCount,
        0,
      );
    const { refreshFx } = require("../src/lib/fx-job.ts");
    await setup.query(
      "DELETE FROM freight.fx;INSERT INTO freight.fx(currency,rate,effective) VALUES ('GBP',160,CURRENT_DATE-10),('USD',130,CURRENT_DATE-10)",
    );
    const date = new Date().toISOString().slice(0, 10);
    const rates = [
      { date, quote: "GBP", base: "KES", rate: 1 / 165 },
      { date, quote: "USD", base: "KES", rate: 1 / 300 },
    ];
    global.fetch = async () => Response.json(rates);
    assert.equal(await refreshFx(), "retry");
    assert.equal((await settleKes(db(), 1, "GBP")).total, 160);
    rates[1].rate = 1 / 129;
    await db().query("UPDATE freight.fx_schedule SET next_run=now()");
    assert.deepEqual((await Promise.all([refreshFx(), refreshFx()])).sort(), [
      "idle",
      "updated",
    ]);
    assert.equal((await settleKes(db(), 1, "GBP")).total, 165);
    assert.equal(await refreshFx(), "idle");
    assert(
      (
        await db().query(
          "SELECT 1 FROM freight.fx_schedule WHERE next_run-last_success=interval '14 days'",
        )
      ).rowCount,
    );
    assert(
      (
        await db().query(
          "SELECT 1 FROM freight.mail_activity WHERE outcome='Failed'",
        )
      ).rowCount,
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
