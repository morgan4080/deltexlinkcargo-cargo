"use client";
import { useEffect, useState } from "react";
import { searchAudit } from "@/app/freight-actions";
import { roles, type AuditEntry } from "@/lib/permissions";
import type { Desk } from "@/lib/freight";
const blank = { query: "", role: "", from: "", to: "", page: 0 };
export function AuditLog({ queues }: { queues: Desk["queues"] }) {
  const [filters, apply] = useState(blank);
  const [result, setResult] = useState<{
    filters: typeof blank;
    rows: AuditEntry[] | null;
  }>();
  useEffect(() => {
    let active = true;
    searchAudit(filters).then(
      (rows) => {
        if (active) setResult({ filters, rows });
      },
      () => {
        if (active) setResult({ filters, rows: null });
      },
    );
    return () => {
      active = false;
    };
  }, [filters]);
  const rows = result?.filters === filters ? result.rows : undefined;
  return (
    <>
      <h2>Audit trail</h2>
      <p>Review changes by operator, action or record. All times are UTC.</p>
      {queues && (
        <div className="mail-stats">
          Customer emails · {queues.sent} sent ·{" "}
          {queues.pending - queues.failed} queued · {queues.failed} need review
        </div>
      )}
      <form
        className="audit-filter"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          apply({ ...blank, ...Object.fromEntries(data) });
        }}
        onReset={() => apply({ ...blank })}
      >
        <label>
          Search events
          <input
            type="search"
            name="query"
            maxLength={140}
            placeholder="Name, action or ID"
          />
        </label>
        <label>
          Role
          <select name="role">
            <option value="">All roles</option>
            {[...roles, "guest", "customer", "system"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" name="from" />
        </label>
        <label>
          To
          <input type="date" name="to" />
        </label>
        <button className="primary">Apply</button>
        <button type="reset" className="link">
          Clear
        </button>
      </form>
      {rows === undefined ? (
        <p>Loading audit trail…</p>
      ) : rows === null ? (
        <p role="alert">
          Unable to read audit events. Check your access or retry.
        </p>
      ) : (
        <>
          {!rows.length && <p>No events match these filters.</p>}
          {rows.slice(0, 25).map((row) => (
            <details className="log-entry" key={row.id}>
              <summary>
                <span>
                  <b>{row.action}</b>
                  <small>{row.entity}</small>
                </span>
                <span>
                  {row.actor}
                  <small>{row.role}</small>
                </span>
                <time dateTime={row.at}>
                  {row.at.slice(0, 16).replace("T", " ")}
                </time>
              </summary>
              <dl className="facts">
                {Object.entries(row.details).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>
                      {typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value)}
                    </dd>
                  </div>
                ))}
              </dl>
              <small>Event ID · {row.id}</small>
            </details>
          ))}
          <div className="desk-row">
            <button
              className="link"
              disabled={!filters.page}
              onClick={() => apply({ ...filters, page: filters.page - 1 })}
            >
              Previous
            </button>
            Page {filters.page + 1}
            <button
              className="link"
              disabled={rows.length < 26}
              onClick={() => apply({ ...filters, page: filters.page + 1 })}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}
