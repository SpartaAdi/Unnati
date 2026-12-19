import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next = "/" } = await searchParams;
  const configured = isSupabaseConfigured();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface shadow-xs">
          <span className="h-6 w-6 rounded-full border-[3px] border-ink bg-emerald" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">
          Anchor
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Private emotional mastery workspace
        </p>
      </div>

      <div className="bento-card p-6">
        {!configured && (
          <div className="mb-4 rounded-2xl bg-amber-soft px-4 py-3 text-xs font-medium leading-relaxed text-ink">
            Supabase isn&apos;t configured yet. Add your project URL and anon
            key to <code className="font-mono">.env.local</code>, or{" "}
            <Link href="/" className="font-semibold underline">
              continue in preview mode
            </Link>
            .
          </div>
        )}
        <LoginForm next={next} />
      </div>
    </main>
  );
}
