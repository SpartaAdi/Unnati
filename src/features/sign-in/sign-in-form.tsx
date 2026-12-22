"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useSession } from "@/lib/data-provider";

export function SignInForm({ onDone }: { onDone?(): void }) {
  const { signIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setProblem(null);
    const wrong = await signIn(String(form.get("email")), String(form.get("password")));
    setBusy(false);
    setProblem(wrong);
    if (!wrong) onDone?.();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field label="Email" name="email" type="email" autoComplete="username" autoCapitalize="none" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Signing in" : "Sign in"}
        </Button>
        {problem && <p role="alert">{problem}</p>}
      </div>
    </form>
  );
}
