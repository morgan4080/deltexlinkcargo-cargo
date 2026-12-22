"use client";
import { useActionState } from "react";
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
  });
  const signup = purpose === "signup";
  return (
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
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              maxLength={6}
              required
            />
          </label>
          {signup && (
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            New password (at least 12 characters)
            <input
              type="password"
              name="password"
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
              minLength={12}
              maxLength={72}
              required
              autoComplete="new-password"
            />
          </label>
          {signup && (
            <label className="email-choice">
              <input type="checkbox" name="updates" />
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
          <button
            className="resend"
            disabled={pending}
            type="submit"
            name="resend"
            value="1"
            formNoValidate
          >
            Resend code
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
  );
}
