"use client";

import { useActionState } from "react";
import { Loader2, Lock } from "lucide-react";
import { signInWithPassword, type AuthActionState } from "@/lib/auth/actions";

const initialState: AuthActionState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(
    signInWithPassword,
    initialState,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-xs font-semibold uppercase tracking-wider text-ink-muted"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="min-h-[48px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-xs font-semibold uppercase tracking-wider text-ink-muted"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className="min-h-[48px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
      </div>

      {state.error && (
        <p className="rounded-2xl bg-coral-soft px-4 py-3 text-sm font-medium text-coral">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" />
            Sign in
          </>
        )}
      </button>
    </form>
  );
}
