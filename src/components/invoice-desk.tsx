"use client";
import Link from "next/link";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { saveInvoice, invoiceAction } from "@/app/manage/invoice-action";
import { useRouter } from "next/navigation";
import { paymentMethods } from "@/lib/invoice";
import { currencies, type Method } from "@/lib/commerce";
import {
  amount,
  invoiceMoney,
  convertedCents,
  type Invoice,
  total,
  type Line,
  type Summary,
} from "@/lib/invoice";
import "./invoice.css";
const blank = (): Line => ({
  awb: "",
  destination: "",
  description: "",
  pcs: "1",
  kg: "",
  basis: "kg",
  price: "",
});
const details = [
  ["customer", "Bill to", 80],
  ["contact", "Phone or email", 90],
  ["address", "Billing address", 120],
  ["rep", "Representative", 60],
  ["via", "Shipped via", 50],
  ["awb", "Shipment AWB", 40],
  ["terms", "Special terms", 120],
] as const;
function Download({ serial }: { serial: string }) {
  return (
    <a
      href={"/api/invoices/" + serial}
      download
      aria-label={"Download invoice DLC55-" + serial}
    >
      Download PDF ↓
    </a>
  );
}
function InvoiceRecord({ i }: { i: Summary }) {
  const [panel, setPanel] = useState<"payment" | "email" | null>(null);
  const [feedback, setFeedback] = useState<{
    message?: string;
    error?: string;
  }>({});
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const total = invoiceMoney(Number(i.total), i.currency);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !panel) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const result = await invoiceAction(i.serial, {
        ...fields,
        action: panel,
        last: i.mailId ?? "",
      });
      setFeedback(result);
      if (!result.error) setPanel(null);
    } catch {
      setFeedback({
        error: "Refresh to check the latest status before trying again.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="invoice-record">
      <div>
        <strong>{i.customer}</strong>
        <small>
          DLC55-{i.serial} · {i.date}
          {i.awb ? " · " + i.awb : ""}
        </small>
        {i.paid && (
          <small>
            {i.method} · {i.reference} · {i.paid} EAT
          </small>
        )}
        {i.mailStatus && (
          <small>
            Email {i.mailStatus.toLowerCase()} · {i.recipient}
            {i.mailed ? " · " + i.mailed + " EAT" : ""}
          </small>
        )}
      </div>
      <div>
        <b>{total}</b>
        {i.exchangeRate && i.currency !== "KES" && (
          <small>
            1 {i.currency} = {i.exchangeRate} KES
          </small>
        )}
        <small>{i.paid ? "Paid in full" : "Unpaid"}</small>
      </div>
      <Download serial={i.serial} />
      <div className="invoice-actions">
        {i.mailStatus === "Queued" ? (
          <button
            type="button"
            onClick={() => {
              setFeedback({});
              router.refresh();
            }}
          >
            Refresh email status
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            aria-expanded={panel === "email"}
            onClick={() => {
              setFeedback({});
              setPanel(panel === "email" ? null : "email");
            }}
          >
            Email invoice
          </button>
        )}
        {!i.paid && (
          <button
            type="button"
            disabled={busy}
            aria-expanded={panel === "payment"}
            onClick={() => {
              setFeedback({});
              setPanel(panel === "payment" ? null : "payment");
            }}
          >
            Record full payment
          </button>
        )}
      </div>
      {panel && (
        <form key={panel} className="invoice-action" onSubmit={submit}>
          <fieldset disabled={busy}>
            {panel === "email" ? (
              <>
                <label>
                  Client email
                  <input
                    name="recipient"
                    type="email"
                    required
                    maxLength={254}
                    defaultValue={
                      i.recipient || (i.contact?.includes("@") ? i.contact : "")
                    }
                  />
                </label>
                <small>
                  Check the recipient before sending the{" "}
                  {i.paid ? "paid" : "unpaid"} invoice for {i.customer}. The PDF
                  includes billing and shipment details.
                </small>
              </>
            ) : (
              <>
                <div className="invoice-fields">
                  <label>
                    Cleared amount ({i.currency})
                    <input
                      name="amount"
                      type="number"
                      inputMode="decimal"
                      required
                      step="0.01"
                      min={Number(i.total) / 100}
                      max={Number(i.total) / 100}
                    />
                  </label>
                  <label>
                    Payment method
                    <select name="method" required defaultValue="">
                      <option value="">Select method</option>
                      {paymentMethods
                        .filter((m) => i.currency === "KES" || m !== "M-PESA")
                        .map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Transaction reference
                    <input
                      name="reference"
                      minLength={3}
                      maxLength={80}
                      required
                    />
                  </label>
                </div>
                <small>
                  Verify the full {total} against the payment record. This
                  creates a permanent payment entry. Partial payments are not
                  accepted.
                </small>
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Saving…"
                : panel === "email"
                  ? "Send PDF by email"
                  : "Confirm full payment"}
            </button>
          </fieldset>
        </form>
      )}
      {feedback.error && <p role="alert">{feedback.error}</p>}
      {feedback.message && <p role="status">{feedback.message}</p>}
    </article>
  );
}
export function InvoiceDesk({
  history,
  rates,
  methods,
}: {
  history: Summary[];
  rates: { currency: string; rate: number }[];
  methods: Method[];
}) {
  const [currency, setCurrency] = useState<Invoice["currency"]>("KES");
  const [rate, setRate] = useState("1");
  const selected = methods.filter((m) => m.currency === currency);
  const valid = selected.length > 0 && selected.length <= 2;
  function changeCurrency(code: Invoice["currency"]) {
    setCurrency(code);
    const fx = rates.find((r) => r.currency === code);
    setRate(
      code === "KES" ? "1" : fx ? fx.rate.toFixed(8).replace(/\.?0+$/, "") : "",
    );
  }
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [issued, setIssued] = useState("");
  const requestId = useRef("");
  const saved = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (issued) {
      saved.current?.focus({ preventScroll: true });
      saved.current?.scrollIntoView({ block: "center" });
    }
  }, [issued]);
  const [query, setQuery] = useState(""),
    [limit, setLimit] = useState(15);
  const results = history.filter((i) =>
    ("DLC55-" + i.serial + " " + i.customer + " " + i.awb + " " + i.date)
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setIssued("");
    try {
      requestId.current ||= crypto.randomUUID();
      const result = await saveInvoice({
        ...fields,
        requestId: requestId.current,
        lines: lines.map((line) => ({ ...line, kg: line.kg || "0" })),
      });
      if (!("serial" in result)) {
        setError(result.error || "Unable to save.");
        return;
      }
      setIssued(result.serial);
      requestId.current = "";
      form.reset();
      changeCurrency("KES");
      setLines([blank()]);
      setQuery("");
      setLimit(15);
    } catch {
      setError(
        "Could not confirm the save. Retry with the same details to avoid a duplicate.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="invoice-desk">
      {issued && (
        <div ref={saved} tabIndex={-1} className="invoice-saved" role="status">
          Invoice DLC55-{issued} saved. <Download serial={issued} />
        </div>
      )}
      <section className="sheet">
        <div className="invoice-row">
          <h2>New invoice</h2>
          <small>{currency} · Payment due on receipt</small>
        </div>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <div className="invoice-fields invoice-fx">
              <label>
                Invoice currency
                <select
                  name="currency"
                  value={currency}
                  onChange={(e) =>
                    changeCurrency(e.target.value as Invoice["currency"])
                  }
                >
                  {currencies.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
              <label>
                Exchange rate (KES per {currency})
                <input
                  name="exchangeRate"
                  type="number"
                  value={rate}
                  readOnly={currency === "KES"}
                  onChange={(e) => setRate(e.target.value)}
                  min="0.00000001"
                  step="0.00000001"
                  max="9999999.99999999"
                  required
                  inputMode="decimal"
                />
              </label>
              <small>
                Enter prices in {currency}. Changing currency keeps the numbers
                you entered. The rate applies only to this invoice.
              </small>
            </div>
            <div className="invoice-fields">
              {details.map(([name, label, max]) => (
                <label key={name}>
                  {label}
                  {name === "customer" ? " *" : ""}
                  <input
                    name={name}
                    maxLength={max}
                    required={name === "customer"}
                    defaultValue={
                      name === "terms" ? "Payment due on receipt" : ""
                    }
                  />
                </label>
              ))}
            </div>
            <h3>Line items</h3>
            {lines.map((line, index) => {
              const update = (key: keyof Line, value: string) =>
                setLines((current) =>
                  current.map((item, i) =>
                    i === index ? { ...item, [key]: value } : item,
                  ),
                );
              return (
                <fieldset
                  className="invoice-line"
                  key={index}
                  aria-label={"Line " + (index + 1)}
                >
                  <div className="invoice-row">
                    <strong>Item {index + 1}</strong>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLines(lines.filter((_, i) => i !== index))
                        }
                        aria-label={"Remove line " + (index + 1)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="invoice-fields">
                    {(
                      [
                        ["description", "Description", 100],
                        ["awb", "AWB", 25],
                        ["destination", "Destination", 50],
                      ] as const
                    ).map(([k, title, max]) => (
                      <label key={k}>
                        {title}
                        <input
                          value={line[k]}
                          maxLength={max}
                          onChange={(e) => update(k, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                  <div className="invoice-numbers">
                    <label>
                      Charge by
                      <select
                        value={line.basis}
                        onChange={(e) => update("basis", e.target.value)}
                      >
                        <option value="kg">Kilogram</option>
                        <option value="piece">Piece</option>
                        <option value="flat">Flat fee</option>
                      </select>
                    </label>
                    {(
                      [
                        ["pcs", "Pieces"],
                        ["kg", "Weight (kg)"],
                        ["price", "Unit price (" + currency + ")"],
                      ] as const
                    ).map(([k, title]) => (
                      <label key={k}>
                        {title}
                        <input
                          type="number"
                          inputMode={k === "pcs" ? "numeric" : "decimal"}
                          required={k !== "kg" || line.basis === "kg"}
                          min={
                            k === "pcs"
                              ? 1
                              : k === "kg" && line.basis !== "kg"
                                ? 0
                                : 0.01
                          }
                          max={k === "pcs" ? 99999 : 9999999.99}
                          step={k === "pcs" ? 1 : 0.01}
                          value={line[k]}
                          onChange={(e) => update(k, e.target.value)}
                        />
                      </label>
                    ))}
                    <div>
                      <small>Amount</small>
                      <strong>{invoiceMoney(amount(line), currency)}</strong>
                    </div>
                  </div>
                </fieldset>
              );
            })}
            <button
              className="add-charge"
              type="button"
              disabled={lines.length >= 100}
              onClick={() => setLines([...lines, blank()])}
            >
              + Add line item
            </button>
            <div className="invoice-row invoice-total">
              <div>
                <small>Total due</small>
                <output>{invoiceMoney(total(lines), currency)}</output>
                {currency !== "KES" && (
                  <small>
                    KES equivalent for reference ·{" "}
                    {invoiceMoney(convertedCents(total(lines), rate))}
                  </small>
                )}
              </div>
              <button className="primary" disabled={busy || !valid}>
                {busy ? "Generating…" : "Generate invoice"}
              </button>
            </div>
            {valid ? (
              <div className="invoice-banks">
                {selected.map((m) => (
                  <div key={m.name + m.account}>
                    <strong>
                      {m.name} · {currency}
                    </strong>
                    <small>{m.provider}</small>
                    <small>{m.account}</small>
                    <small>{m.instructions}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p role="alert">
                Enable one or two {currency} bank or Paybill methods in{" "}
                <Link href="/manage/payments">Payment settings</Link> before
                issuing.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </fieldset>
        </form>
      </section>
      <section className="sheet">
        <div className="invoice-row">
          <h2>Invoice history ({history.length})</h2>
          <input
            type="search"
            aria-label="Search invoices"
            placeholder="Invoice number, client, AWB or date"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(15);
            }}
          />
        </div>
        {!results.length && (
          <p>
            {history.length
              ? "No matching invoices."
              : "Your generated invoices will appear here."}
          </p>
        )}
        {results.slice(0, limit).map((i) => (
          <InvoiceRecord key={i.serial} i={i} />
        ))}
        {limit < results.length && (
          <button type="button" onClick={() => setLimit(limit + 15)}>
            Show more invoices
          </button>
        )}
      </section>
    </div>
  );
}
