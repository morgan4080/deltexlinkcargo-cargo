import { useState, type ComponentProps } from "react";
import { Icon } from "./icon";
import { Direct, Offices } from "./direct";
import type { ContactInfo } from "@/lib/content";

export type Draft = Record<string, string>;
export type Submission = {
  key: "contact";
  body: string;
  email: string;
};
type InquiryProps = {
  config: ContactInfo;
  draft: Draft;
  save: (data: Draft) => void;

  review: (submission: Submission) => void;
};

function Field({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
function Choice({
  label,
  name,
  options,
  draft,
}: {
  label: string;
  name: string;
  options: string[];
  draft: Draft;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={draft[name]}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
function snapshot(form: HTMLFormElement) {
  return Object.fromEntries(
    [...new FormData(form)].map(([k, v]) => [k, String(v)]),
  );
}
export function Inquiry({ config, draft, save, review }: InquiryProps) {
  const field = (name: string) => ({ name, defaultValue: draft[name] });
  return (
    <form
      id="contact"
      onChange={(e) => save(snapshot(e.currentTarget))}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        for (const el of form.elements) {
          if (
            (el instanceof HTMLInputElement ||
              el instanceof HTMLTextAreaElement) &&
            el.required &&
            !el.value.trim()
          ) {
            el.setCustomValidity("Enter a value.");
            el.reportValidity();
            return;
          }
        }
        const data = snapshot(form);
        save(data);
        review({
          key: "contact",
          body: [
            data.topic,
            data.message,
            data.company,
            data.name,
            data.email,
            data.phone,
          ]
            .filter(Boolean)
            .join("\n"),
          email: data.email,
        });
      }}
      onInput={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
          e.target.setCustomValidity("");
      }}
    >
      <div>
        <div>
          <Direct config={config} />
          <details>
            <summary>Warehouse locations and phone numbers</summary>
            <Offices />
          </details>
          <Choice
            name="topic"
            label="Topic"
            options={[
              "General inquiry",
              "Product sourcing",
              "Shopping",
              "Marketplace",
              "My order",
            ]}
            draft={draft}
          />
          <label>
            How can we help?
            <textarea rows={3} required {...field("message")} />
          </label>

          <Field
            label="Company"
            autoComplete="organization"
            {...field("company")}
          />
          <Field label="Full name" autoComplete="name" {...field("name")} />
          <div className="two">
            <Field
              type="email"
              label="Work email"
              autoComplete="email"
              {...field("email")}
            />
            <Field
              type="tel"
              label="Phone (optional)"
              required={false}
              autoComplete="tel"
              {...field("phone")}
            />
          </div>
          <small>Deltex uses these details to respond to your inquiry.</small>
          <button className="primary">
            Review inquiry <Icon name="arrow" />
          </button>
        </div>
      </div>
    </form>
  );
}
type ReviewProps = {
  submission: Submission;
  live: boolean;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  edit: () => void;
  done: () => void;
};
export function Review({
  submission,
  live,
  busy,
  setBusy,
  edit,
  done,
}: ReviewProps) {
  const [error, setError] = useState("");
  const label = "inquiry";
  function download() {
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob(["Deltex Link Cargo — " + label + "\n\n" + submission.body], {
        type: "text/plain",
      }),
    );
    link.href = url;
    link.download = "deltex-" + submission.key + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function submit() {
    if (!live) return download();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission),
        signal: AbortSignal.timeout(20000),
      });
      const result = response.ok ? await response.json() : null;
      if (result?.ok) {
        done();
        return;
      }
      if (response.status === 400 || response.status === 413) {
        setError("Check your email and shorten the request before sending.");
        return;
      }
      throw Error();
    } catch {
      setError("We couldn’t confirm receipt. Your details are still here.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="review">
        <pre>{submission.body}</pre>
        <button className="link" disabled={busy} onClick={edit}>
          Edit details
        </button>
      </div>
      <small>
        {live
          ? "We’ll send a confirmation to your email."
          : "Online delivery is unavailable. Download your details to share with Deltex. Nothing has been sent."}
      </small>
      <button id="submit" className="primary" disabled={busy} onClick={submit}>
        {busy
          ? "Sending…"
          : error
            ? "Try again"
            : (live ? "Send " : "Download ") + label}
      </button>
      <output className="error">{error}</output>
    </>
  );
}
