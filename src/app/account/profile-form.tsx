"use client";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import type { Profile } from "@/lib/profile";
import { saveAccount } from "./actions";

const channels = [
  ["whatsapp", "WhatsApp", "whatsapp"],
  ["emailUpdates", "Email", "envelope"],
  ["sms", "SMS", "message"],
] as const;
export function ProfileForm({
  initial,
  username,
}: {
  initial: Profile;
  username: string;
}) {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [message, notify] = useState("");
  const [error, report] = useState("");
  const [pending, start] = useTransition();
  const changed = (Object.keys(form) as (keyof Profile)[]).some(
    (k) => form[k] !== saved[k],
  );
  function update(patch: Partial<Profile>) {
    notify("");
    report("");
    setForm((old) => ({ ...old, ...patch }));
  }
  const normalized = form.phone.replace(/[ ()-]/g, "");
  const phoneValid = /^\+[1-9]\d{7,14}$/.test(normalized);
  const needsNumber = form.sms || form.whatsapp;
  const numberChanged =
    saved.phone !== normalized && (saved.sms || saved.whatsapp);
  return (
    <form
      className="workspace-width workspace-main settings-grid"
      onSubmit={(event) => {
        event.preventDefault();
        if (!changed || pending) return;
        if ((needsNumber || normalized) && !phoneValid) {
          report("Enter your mobile number with a country code to continue.");
          document.getElementById("mobile")?.focus();
          return;
        }
        start(async () => {
          try {
            const result = await saveAccount(form);
            if (result.profile) {
              setSaved(result.profile);
              setForm(result.profile);
              notify("Account changes saved.");
              report("");
            } else report(result.error || "Please retry.");
          } catch {
            report("Connection interrupted. Reload to check your changes.");
          }
        });
      }}
    >
      <fieldset disabled={pending} className="settings-card">
        <legend>Profile details</legend>
        <div className="identity">
          <span>
            {(form.name.trim() || username).slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{form.name.trim() || username}</strong>
            <small>@{username}</small>
          </div>
        </div>
        <label>
          Full name
          <input
            autoComplete="name"
            maxLength={100}
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="Your name"
          />
        </label>
        <div className="settings-pair">
          <label>
            Company
            <input
              autoComplete="organization"
              maxLength={100}
              value={form.company}
              onChange={(e) => update({ company: e.target.value })}
            />
          </label>
          <label>
            Job title
            <input
              autoComplete="organization-title"
              maxLength={100}
              value={form.jobTitle}
              onChange={(e) => update({ jobTitle: e.target.value })}
            />
          </label>
        </div>
        <label>
          Mobile number
          <input
            id="mobile"
            type="tel"
            autoComplete="tel"
            required={needsNumber}
            aria-describedby="mobile-help"
            value={form.phone}
            maxLength={40}
            placeholder="+254 712 345 678"
            onChange={(e) => {
              const phone = e.target.value;
              update(
                phone.replace(/[ ()-]/g, "") !== normalized
                  ? { phone, whatsapp: false, sms: false }
                  : { phone },
              );
            }}
          />
        </label>
        <small id="mobile-help">
          {numberChanged
            ? "Your number changed. Select the channels you want for this number."
            : "Include your country code for WhatsApp and SMS."}
        </small>
        <label>
          Sign-in email
          <input type="email" readOnly value={form.email} />
        </label>
        <small>Contact Deltex to change your sign-in email.</small>
      </fieldset>
      <fieldset disabled={pending} className="settings-card">
        <legend>Notifications</legend>
        <p>
          I agree to receive quote, booking and shipment updates through the
          channels I select.
        </p>
        {channels.map(([key, title, icon]) => (
          <label key={key} className="channel">
            <span className="channel-icon">
              <Icon name={icon} />
            </span>
            <span>
              {title}
              <small>
                {key === "emailUpdates"
                  ? form.email
                  : phoneValid
                    ? form.phone
                    : "Add a mobile number"}
              </small>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label={title}
              checked={form[key]}
              onChange={(e) => update({ [key]: e.target.checked })}
            />
          </label>
        ))}
        <p className="settings-note">
          You can withdraw consent at any time. Your welcome email is separate.
          WhatsApp and SMS choices are saved for when delivery becomes
          available.
        </p>
      </fieldset>
      <div className="save-bar">
        <div
          role="status"
          aria-live="polite"
          className={error ? "profile-error" : ""}
        >
          {error || message || (changed ? "Unsaved changes" : "")}
        </div>
        <button
          type="button"
          disabled={pending || !changed}
          onClick={() => {
            setForm(saved);
            notify("");
            report("");
          }}
        >
          Discard
        </button>
        <button className="primary" disabled={pending || !changed}>
          {pending ? "Saving…" : "Save changes"}
          <Icon name="arrow" />
        </button>
      </div>
    </form>
  );
}
