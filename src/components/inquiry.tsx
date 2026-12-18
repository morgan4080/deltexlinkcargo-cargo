import { useState, type ComponentProps } from "react";
import { Icon } from "./icon";
import type { Cargo } from "@/lib/freight";
import { Direct } from "./direct";
import type { Route, ContactInfo, ServiceRequest } from "@/lib/content";

export type Draft = Record<string, string>;
export type Submission = {
  key: "contact" | "quote";
  body: string;
  email: string;
  cargo?: Cargo;
  requestId?: string;
};
export type Receipt = { ref: string; code: string | null; mailed: boolean };
type InquiryProps = {
  request?: ServiceRequest;
  kind: Submission["key"];
  route: Route;
  config: ContactInfo;
  draft: Draft;
  save: (data: Draft) => void;
  editRoute: () => void;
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
const positive = { type: "number", min: 0.000001, step: "any" };
const dimensions = ["Length", "Width", "Height"];
export function Inquiry({
  request,
  kind,
  route,
  config,
  draft,
  save,
  editRoute,
  review,
}: InquiryProps) {
  const quote = kind === "quote";
  const [lines, setLines] = useState(() => {
    const ids = Object.keys(draft)
      .filter((k) => /^pieces\d+$/.test(k))
      .map((k) => Number(k.slice(6)));
    return ids.length ? ids : [0];
  });
  const standalone = request?.inputs;
  const summary = [
    request?.service.name ??
      (route.mode === "Specialist"
        ? "Specialist logistics"
        : route.mode + " freight"),
    request?.option,
    ...(standalone ?? [route.origin + " → " + route.destination]),
  ]
    .filter(Boolean)
    .join(" · ");
  const field = (name: string) => ({ name, defaultValue: draft[name] });
  return (
    <form
      id={quote ? "cargo" : "contact"}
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
        const body = quote
          ? [
              summary,
              "Cargo: " + data.goods,
              ...(!standalone ? lines : []).map(
                (id) =>
                  data["pieces" + id] +
                  " × " +
                  dimensions.map((n) => data[n + id]).join(" × ") +
                  " " +
                  data["unit" + id] +
                  " per piece",
              ),
              !standalone &&
                "Total gross weight: " + data.weight + " " + data.mass,
              !standalone &&
                "Incoterm: " +
                  data.terms +
                  (data.named ? " · " + data.named : ""),
              data.handling && "Handling: " + data.handling,
              data.date && "Ready: " + data.date,
              data.notes,
            ]
          : [data.topic, data.message];
        review({
          key: kind,
          ...(quote
            ? {
                requestId: crypto.randomUUID(),
                cargo: {
                  product: data.goods,
                  mode: standalone
                    ? request.service.slug === "customs-clearance"
                      ? "Customs"
                      : "Warehousing"
                    : route.mode || "Specialist",
                  origin:
                    standalone?.[0]?.split(": ").slice(1).join(": ") ??
                    route.origin,
                  destination: standalone ? "Service only" : route.destination,
                  ...(!standalone
                    ? {
                        weight: Number(data.weight),
                        mass: data.mass as "kg" | "lb",
                        packages: lines.map((id) => ({
                          pieces: Number(data["pieces" + id]),
                          unit: data["unit" + id] as "cm" | "in",
                          size: dimensions.map((n) => Number(data[n + id])) as [
                            number,
                            number,
                            number,
                          ],
                        })),
                      }
                    : {}),
                },
              }
            : {}),
          body: [...body, data.company, data.name, data.email, data.phone]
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
      <div className={quote ? "cargo" : ""}>
        <div>
          {quote ? (
            <>
              <h3>Shipment details</h3>
              <Field label="Cargo description" {...field("goods")} />
              {!standalone && (
                <>
                  <div className="two">
                    <Field
                      label="Total gross weight"
                      {...field("weight")}
                      {...positive}
                    />
                    <Choice
                      label="Weight unit"
                      name="mass"
                      options={["kg", "lb"]}
                      draft={draft}
                    />
                  </div>
                  <h3>Dimensions per piece</h3>
                  {lines.map((id) => (
                    <div key={id} className="line">
                      <div className="two">
                        <Field
                          label="Pieces"
                          type="number"
                          step={1}
                          min={1}
                          {...field("pieces" + id)}
                        />
                        <Choice
                          label="Dimension unit"
                          name={"unit" + id}
                          options={["cm", "in"]}
                          draft={draft}
                        />
                      </div>
                      <div className="measure">
                        {dimensions.map((n) => (
                          <Field
                            key={n}
                            label={n}
                            {...field(n + id)}
                            {...positive}
                          />
                        ))}
                        {id > 0 && (
                          <button
                            type="button"
                            className="link remove"
                            onClick={() => {
                              setLines(lines.filter((i) => i !== id));
                              const copy = { ...draft };
                              for (const n of [...dimensions, "pieces", "unit"])
                                delete copy[n + id];
                              save(copy);
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="link"
                    id="add"
                    onClick={() => {
                      const id = Math.max(...lines) + 1;
                      setLines([...lines, id]);
                      save({ ...draft, ["pieces" + id]: "" });
                    }}
                  >
                    + Add another size
                  </button>
                  <div className="two">
                    <Choice
                      label="Incoterm"
                      name="terms"
                      options={"I’m not sure|EXW|FCA|CPT|CIP|DAP|DPU|DDP|FAS|FOB|CFR|CIF".split(
                        "|",
                      )}
                      draft={draft}
                    />
                    <Field
                      label="Named place (optional)"
                      required={false}
                      {...field("named")}
                    />
                  </div>
                </>
              )}
              {!standalone && route.mode === "Specialist" && (
                <Field
                  label="Handling needs, temperature or urgency"
                  {...field("handling")}
                />
              )}
              <Field
                label={
                  standalone
                    ? "Required date (optional)"
                    : "Ready date (optional)"
                }
                type="date"
                required={false}
                {...field("date")}
              />
              <label>
                Notes (optional)
                <textarea {...field("notes")} />
              </label>
              <h3>Contact details</h3>
            </>
          ) : (
            <>
              <Direct config={config} />
              <Choice
                name="topic"
                label="Topic"
                options={[
                  "General inquiry",
                  "Warehousing and distribution",
                  "Customs clearance",
                  "Specialist logistics",
                ]}
                draft={draft}
              />
              <label>
                How can we help?
                <textarea rows={3} required {...field("message")} />
              </label>
            </>
          )}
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
            Review {quote ? "quote request" : "inquiry"} <Icon name="arrow" />
          </button>
        </div>
        {quote && (
          <aside>
            <small>Step 2 of 2</small>
            <h3>{summary}</h3>
            <button type="button" className="link" onClick={editRoute}>
              {standalone ? "Edit service details" : "Edit route"}
            </button>
            <small>
              After submission, we’ll reply within two business hours with
              routing options, transit times and pricing.
            </small>
          </aside>
        )}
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
  done: (receipt?: Receipt) => void;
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
  const label = submission.key === "quote" ? "quote request" : "inquiry";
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
    if (!live && submission.key !== "quote") return download();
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
        done(submission.key === "quote" ? result : undefined);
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
        {submission.key === "quote" && (
          <button className="link" disabled={busy} onClick={download}>
            Download quote request
          </button>
        )}
      </div>
      <small>
        {submission.key === "quote"
          ? "Track this request in your customer portal. If you’re signed out, save the private code shown after submission."
          : live
            ? "We’ll send a confirmation to your email."
            : "Online delivery is unavailable. Download your details to share with your freight contact. Nothing has been sent."}
      </small>
      <button id="submit" className="primary" disabled={busy} onClick={submit}>
        {busy
          ? "Sending…"
          : error
            ? "Try again"
            : (live || submission.key === "quote" ? "Send " : "Download ") +
              label}
      </button>
      <output className="error">{error}</output>
    </>
  );
}
