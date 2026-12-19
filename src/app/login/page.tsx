import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { UnnatiLogo } from "@/components/unnati-logo";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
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
      <div className="mb-8 flex flex-col items-center text-center">
        <UnnatiLogo size={68} />
        <h1 className="mt-4 text-[28px] font-bold tracking-tight text-ink">
          {APP_NAME}
        </h1>
        <p className="mt-1 text-sm font-medium text-ink-secondary">
          {APP_TAGLINE}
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
        <p className="mt-4 text-center text-[11px] text-ink-muted">
          You&apos;ll stay signed in automatically on this device.
        </p>
      </div>
    </main>
  );
}
