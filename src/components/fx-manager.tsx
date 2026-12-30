"use client";
import { useState, useTransition } from "react";
import { submitCommerce } from "@/app/commerce-actions";
import { useShipment } from "./shipment";
import type { Fx } from "@/lib/pricing";
export function FxManager() {
  const { market } = useShipment();
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const [editing, edit] = useState<Fx>();
  const available = Intl.supportedValuesOf("currency").filter(
    (c) => c !== "KES" && !market.fx.some((f) => f.currency === c),
  );
  function send(form: FormData) {
    start(async () => {
      try {
        const result = await submitCommerce(form);
        setMessage(result.message || result.error || "Please retry.");
        if (result.message) {
          edit(undefined);
          window.dispatchEvent(new Event("deltex-rates"));
        }
      } catch {
        setMessage("Unable to save the exchange rate. Please retry.");
      }
    });
  }
  return (
    <details open className="sheet fx-panel" id="fx">
      <summary>Exchange rates · KES base</summary>
      <p>
        Enter Kenyan shillings per one unit of foreign currency. New quotes and
        orders use these rates for conversion. Orders support GBP and KES
        payments. Issued totals stay fixed. Scheduled refreshes replace manual
        entries with Frankfurter reference rates.
      </p>
      {market.fx.map((row) => (
        <div key={row.currency} className="fx-line">
          <strong>
            1 {row.currency} = {row.rate} KES
          </strong>
          <small>Effective {row.effective}</small>
          <button className="light" disabled={busy} onClick={() => edit(row)}>
            Edit
          </button>
          <button
            className="light"
            disabled={busy}
            onClick={() => {
              if (
                !window.confirm(
                  "Remove " +
                    row.currency +
                    " from conversions? New offers in this currency will be blocked.",
                )
              )
                return;
              const data = new FormData();
              data.set("action", "fx-delete");
              data.set("revision", row.version);
              data.set("currency", row.currency);
              send(data);
            }}
          >
            Delete
          </button>
        </div>
      ))}
      <form
        key={editing?.version ?? market.fx.map((f) => f.version).join()}
        onSubmit={(e) => {
          e.preventDefault();
          send(new FormData(e.currentTarget));
        }}
      >
        <input
          type="hidden"
          name="action"
          value={editing ? "fx-update" : "fx-create"}
        />
        {editing && (
          <input type="hidden" name="revision" value={editing.version} />
        )}
        <div className="fx-fields">
          <label>
            Currency
            <select
              required
              name="currency"
              defaultValue={editing?.currency || ""}
            >
              {editing ? (
                <option>{editing.currency}</option>
              ) : (
                <>
                  <option value="">Choose currency</option>
                  {available.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </>
              )}
            </select>
          </label>
          <label>
            KES per unit
            <input
              name="rate"
              type="number"
              min="0.00000001"
              max="100000000"
              step="0.00000001"
              required
              defaultValue={editing?.rate}
            />
          </label>
          <label>
            Effective date
            <input
              type="date"
              name="effective"
              required
              max={new Date().toISOString().slice(0, 10)}
              defaultValue={
                editing?.effective ?? new Date().toISOString().slice(0, 10)
              }
            />
          </label>
        </div>
        <button disabled={busy} className="primary">
          {editing ? "Save rate" : "Add rate"}
        </button>
        {editing && (
          <button
            className="light"
            type="button"
            onClick={() => edit(undefined)}
          >
            Cancel
          </button>
        )}
        <output role="status">{message}</output>
      </form>
    </details>
  );
}
