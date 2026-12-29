"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { PasswordField } from "../login/form";
import { privacyAction } from "./privacy-actions";
export function PrivacyControls({ requested }: { requested: boolean }) {
  const [review, setReview] = useState(requested);
  const [intent, setIntent] = useState<"export" | "delete" | "withdraw" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !intent) return;
    const form = event.currentTarget;
    const payload = new FormData(form);
    payload.set("intent", intent);
    setBusy(true);
    setMessage("");
    try {
      const result = await privacyAction(payload);
      form.reset();
      if ("error" in result) {
        setMessage(result.error ?? "Please retry.");
        return;
      }
      if ("withdrawn" in result) {
        setReview(false);
        setIntent(null);
        setMessage("Your deletion request has been withdrawn.");
        return;
      }
      if (result.deleted) {
        try {
          Object.keys(sessionStorage)
            .filter((k) => k.startsWith("deltex-"))
            .forEach((k) => sessionStorage.removeItem(k));
          localStorage.removeItem("deltex-currency");
        } catch {}
        window.location.replace("/policies/privacy?deleted=1");
        return;
      }
      if (result.review) {
        setReview(true);
        setIntent(null);
        setMessage("Your deletion request is recorded for review.");
        return;
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(result.data, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "deltex-account-" + new Date().toISOString().slice(0, 10) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage("Download started. Store this file privately.");
      setIntent(null);
    } catch {
      setMessage("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="workspace-width settings-card privacy-controls"
      id="privacy"
    >
      <h2>Your data and privacy</h2>
      {review && (
        <p>
          Your deletion request is under review. Your account remains active
          while we resolve open orders, quotations or shipments. Once they
          close, confirm deletion again below.
        </p>
      )}
      <p>
        Download your profile, preferences, orders, quotes, shipments, payment
        references and account activity in JSON. For separately issued invoices,
        correspondence or other records,{" "}
        <a href="mailto:info@deltexlinkcargo.com">contact our privacy team</a>.{" "}
        <Link href="/policies/privacy">Read the privacy notice</Link>.
      </p>
      <div>
        {review && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setIntent("withdraw")}
          >
            Withdraw deletion request
          </button>
        )}
        {(["export", "delete"] as const).map((action) => (
          <button
            type="button"
            disabled={busy}
            key={action}
            aria-expanded={intent === action}
            onClick={() => {
              setIntent(intent === action ? null : action);
              setMessage("");
            }}
          >
            {action === "export" ? "Download my data" : "Delete account"}
          </button>
        ))}
      </div>
      {intent && (
        <form key={intent} onSubmit={submit}>
          {intent === "delete" && (
            <>
              <p>
                This permanently removes your login and profile across both
                sites. Download your records first. Open orders, quotes or
                shipments require review. We retain necessary transaction, legal
                and audit records.
              </p>
              <label>
                Type DELETE to confirm
                <input
                  required
                  name="confirmation"
                  pattern="DELETE"
                  autoComplete="off"
                />
              </label>
            </>
          )}
          <PasswordField
            label="Current password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={256}
          />
          <button className="primary" disabled={busy}>
            {busy
              ? "Working…"
              : intent === "delete"
                ? "Permanently delete my account"
                : intent === "withdraw"
                  ? "Confirm withdrawal"
                  : "Download JSON"}
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
