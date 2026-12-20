"use client";
import { useState } from "react";
import { customerEmail, emailEvents } from "@/lib/customer-email";
import type { Desk } from "@/lib/freight";
export function EmailLibrary({ queues }: { queues: Desk["queues"] }) {
  const [kind, choose] = useState("Welcome");
  const [plain, toggle] = useState(false);
  const mode = ["Cleared", "Filed"].includes(kind)
    ? "Customs"
    : ["Completed", "Stored", "Received", "Released"].includes(kind)
      ? "Warehousing"
      : "Air";
  const example = customerEmail(
    {
      kind,
      payload:
        kind === "Welcome"
          ? { account: "preview", name: "Alex" }
          : {
              ref: "DL-EXAMPLE",
              account: "preview",
              mode,
              origin: "China",
              destination: "Kenya",
              total: 82945.13,
              currency: "KES",
              transit: "2–3 days",
              number:
                mode === "Air" &&
                emailEvents.indexOf(kind) >=
                  emailEvents.indexOf("Documents checked")
                  ? "AWB-EXAMPLE"
                  : undefined,
              at: "2026-12-14T09:15:00Z",
            },
    },
    process.env.NEXT_PUBLIC_PORTAL_ORIGIN || "https://deltexlinkcargo.com",
  );
  return (
    <>
      <h2>Customer emails</h2>
      <p>
        {queues?.enabled
          ? "Email delivery is configured."
          : "Delivery is paused until the sender and mail credentials are configured."}{" "}
        These previews use fictional data.
      </p>
      <div className="desk-fields">
        <label>
          Lifecycle event
          <select value={kind} onChange={(e) => choose(e.target.value)}>
            {emailEvents.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Format
          <select
            value={plain ? "text" : "html"}
            onChange={(e) => toggle(e.target.value === "text")}
          >
            <option value="html">HTML</option>
            <option value="text">Plain text</option>
          </select>
        </label>
      </div>
      <p>
        <b>Subject</b> · {example.subject}
      </p>
      {plain ? (
        <pre style={{ whiteSpace: "pre-wrap", font: "inherit" }}>
          {example.text}
        </pre>
      ) : (
        <iframe
          title="Customer email preview"
          sandbox=""
          srcDoc={example.html}
          style={{ width: "100%", height: 650, border: 0, borderRadius: 16 }}
        />
      )}
    </>
  );
}
