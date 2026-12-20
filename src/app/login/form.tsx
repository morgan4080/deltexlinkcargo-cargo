"use client";
import { useActionState } from "react";
import { signIn } from "./actions";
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
