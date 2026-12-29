"use client";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  type ComponentProps,
} from "react";
import { customerAccess, signIn } from "./actions";
import Link from "next/link";

export function PasswordField({
  label,
  ...input
}: ComponentProps<"input"> & { label: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const field =
    input.name === "confirm"
      ? "password confirmation"
      : input.autoComplete === "new-password"
        ? "new password"
        : "password";
  const action = (visible ? "Hide " : "Show ") + field;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input {...input} id={id} type={visible ? "text" : "password"} />
        <button
          type="button"
          className="password-toggle"
          aria-label={action}
          aria-controls={id}
          title={action}
          onClick={() => setVisible(!visible)}
        >
          <svg
            aria-hidden="true"
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {visible ? (
              <path d="M3 3l18 18M9.9 4.8A10 10 0 0 1 12 4.5c6.5 0 10 7.5 10 7.5a18 18 0 0 1-3 4M6 6.5A18 18 0 0 0 2 12s3.5 7.5 10 7.5a10 10 0 0 0 5.5-1.7M10 10a3 3 0 0 0 4 4" />
            ) : (
              <>
                <path d="M2 12s3.5-7.5 10-7.5S22 12 22 12s-3.5 7.5-10 7.5S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>
    </>
  );
}
export function LoginForm({ staff, next }: { staff: boolean; next: string }) {
  const [message, action, pending] = useActionState(signIn, "");
  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="area" value={staff ? "staff" : "portal"} />
      <label>
        Email or username
        <input
          name="identifier"
          required
          autoComplete="username"
          maxLength={254}
        />
      </label>
      <PasswordField
        label="Password"
        name="password"
        required
        autoComplete="current-password"
        maxLength={256}
      />
      <button disabled={pending} className="primary">
        {pending ? "Signing in…" : "Sign in →"}
      </button>
      <output className="error" role="alert">
        {message}
      </output>
    </form>
  );
}

function CodeTimer({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const active = seconds > 0;
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active]);
  return active ? (
    <span role="timer">
      Code expires in {Math.floor(seconds / 60)}:
      {String(seconds % 60).padStart(2, "0")}
    </span>
  ) : (
    <strong role="alert">Code expired. Request a new code below.</strong>
  );
}

export function AccessForm({
  purpose,
  next,
}: {
  purpose: "signup" | "reset";
  next: string;
}) {
  const [state, action, pending] = useActionState(customerAccess, {
    email: "",
    message: "",
    expiresAt: null,
  });
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [updates, setUpdates] = useState(false);
  const signup = purpose === "signup";
  return (
    <>
      {state.email && (
        <form id="resend-code" action={action}>
          <input type="hidden" name="purpose" value={purpose} />
          <input type="hidden" name="stage" value="verify" />
          <input type="hidden" name="email" value={state.email} />
          <input type="hidden" name="resend" value="1" />
        </form>
      )}
      <form action={action}>
        <input type="hidden" name="purpose" value={purpose} />
        <input type="hidden" name="next" value={next} />
        {state.message && <p role="status">{state.message}</p>}
        {state.email ? (
          <div key="verify">
            <input type="hidden" name="email" value={state.email} />
            <input type="hidden" name="stage" value="verify" />
            <label>
              Code sent to {state.email}
              <input
                key={state.expiresAt}
                name="code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
                maxLength={6}
                required
              />
            </label>
            <div className="code-actions">
              {state.expiresAt && (
                <CodeTimer key={state.expiresAt} expiresAt={state.expiresAt} />
              )}
              <button
                className="resend"
                disabled={pending}
                type="submit"
                form="resend-code"
              >
                Resend code
              </button>
            </div>
            {signup && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            <PasswordField
              label="New password (at least 12 characters)"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={12}
              maxLength={72}
              required
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm password"
              name="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={12}
              maxLength={72}
              required
              autoComplete="new-password"
            />
            {signup && (
              <label className="email-choice">
                <input
                  type="checkbox"
                  name="updates"
                  checked={updates}
                  onChange={(e) => setUpdates(e.target.checked)}
                />
                Email me about orders, quotes and account activity. I can change
                this in Account.
              </label>
            )}
            <button className="primary" disabled={pending}>
              {pending
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : "Reset password"}
            </button>
          </div>
        ) : (
          <>
            <label>
              Email address
              <input
                type="email"
                name="email"
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
            {signup && (
              <p>
                Read our <Link href="/policies/privacy">privacy notice</Link>{" "}
                and <Link href="/policies/terms">customer terms</Link> before
                registering.
              </p>
            )}
            <button className="primary" disabled={pending}>
              {pending ? "Sending…" : "Send verification code →"}
            </button>
          </>
        )}
      </form>
    </>
  );
}
