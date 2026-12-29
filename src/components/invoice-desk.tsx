"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { saveInvoice } from "@/app/manage/invoice-action";
import { amount, kes, total, type Line, type Summary } from "@/lib/invoice";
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
export function InvoiceDesk({ history }: { history: Summary[] }) {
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
          <small>KES · Payment due on receipt</small>
        </div>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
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
                        ["price", "Unit price (KES)"],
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
                      <strong>{kes(amount(line))}</strong>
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
                <output>{kes(total(lines))}</output>
              </div>
              <button className="primary" disabled={busy}>
                {busy ? "Generating…" : "Generate invoice"}
              </button>
            </div>
            <small>
              Generates an unpaid PDF with the active KES bank and Paybill
              details. No email is sent.
            </small>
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
          <article key={i.serial} className="invoice-record">
            <div>
              <strong>{i.customer}</strong>
              <small>
                DLC55-{i.serial} · {i.date}
                {i.awb ? " · " + i.awb : ""}
              </small>
            </div>
            <b>{kes(Number(i.total))}</b>
            <Download serial={i.serial} />
          </article>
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
