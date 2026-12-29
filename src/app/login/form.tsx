"use client";
import { useActionState, useEffect, useState } from "react";
import { customerAccess, signIn } from "./actions";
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
      <label>
        Password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          maxLength={256}
        />
      </label>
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
            <label>
              New password (at least 12 characters)
              <input
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={12}
                maxLength={72}
                required
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                name="confirm"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={12}
                maxLength={72}
                required
                autoComplete="new-password"
              />
            </label>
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
            <button className="primary" disabled={pending}>
              {pending ? "Sending…" : "Send verification code →"}
            </button>
          </>
        )}
      </form>
    </>
  );
}
