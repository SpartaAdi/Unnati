import Link from "next/link";
import {
  AlertTriangle,
  Eye,
  HeartPulse,
  Layers,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { RfbaEditor } from "@/components/rfba-editor";
import { signOut } from "@/lib/auth/actions";
import { getDashboardSnapshot } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const { mode, email, profile } = await getDashboardSnapshot();
  const rfba = profile?.rfba_map ?? {};

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`Dossier v${profile?.version ?? 1}`}
        title="Me"
        mode={mode}
        trailing={
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-ink">
            <User className="h-5 w-5" />
          </div>
        }
      />

      {/* Recommended 30-Day Sprint Pillar */}
      <section className="bento-card p-5">
        <div className="flex items-center gap-2 text-emerald">
          <Layers className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em]">
            30-Day Sprint Pillar
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
          {profile?.active_pillar ?? "Unassigned"}
        </p>
        {rfba.health_maintenance && (
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-emerald-soft px-3.5 py-2.5">
            <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
            <p className="text-xs font-medium leading-relaxed text-ink">
              {rfba.health_maintenance}
            </p>
          </div>
        )}
      </section>

      {/* Complete Baseline Review */}
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2 text-emerald">
          <ShieldCheck className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">Strengths</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {(profile?.strengths?.length
            ? profile.strengths
            : ["No strengths recorded yet"]
          ).map((item) => (
            <span
              key={item}
              className="rounded-full bg-emerald-soft px-3 py-1.5 text-xs font-semibold text-emerald"
            >
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2 text-amber">
          <AlertTriangle className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">
            Top 3 Patterns Holding Me Back
          </h2>
        </div>
        <div className="space-y-2">
          {(profile?.top_patterns?.length
            ? profile.top_patterns
            : ["Complete onboarding to surface your top 3 patterns."]
          ).map((pattern, idx) => (
            <div
              key={pattern}
              className="flex items-start gap-3 rounded-2xl bg-amber-soft px-3.5 py-3"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <p className="text-sm font-medium leading-snug text-ink">
                {pattern}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2 text-coral">
          <ShieldAlert className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">
            Root Limiting Beliefs
          </h2>
        </div>
        <div className="space-y-2">
          {(profile?.root_beliefs?.length
            ? profile.root_beliefs
            : ["Complete onboarding to uncover root limiting beliefs."]
          ).map((belief) => (
            <p
              key={belief}
              className="rounded-2xl bg-coral-soft px-3.5 py-3 text-sm font-medium leading-snug text-ink"
            >
              {belief}
            </p>
          ))}
        </div>
      </section>

      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2 text-indigo">
          <Eye className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">Blind Spots</h2>
        </div>
        <div className="space-y-2">
          {(profile?.blind_spots?.length
            ? profile.blind_spots
            : ["Complete onboarding to surface blind spots."]
          ).map((spot) => (
            <p
              key={spot}
              className="rounded-2xl bg-indigo-soft px-3.5 py-3 text-sm font-medium leading-snug text-ink"
            >
              {spot}
            </p>
          ))}
        </div>
      </section>

      {/* Editable 30-Day RFBA Map */}
      {profile && (
        <RfbaEditor profileId={profile.id} initialMap={rfba} mode={mode} />
      )}

      {/* Account & Actions */}
      <section className="bento-card p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-lg font-bold text-ink">
            {(email?.[0] ?? "A").toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">
              {email ?? "Preview Workspace"}
            </p>
            <p className="text-xs text-ink-muted">
              {mode === "live" ? "Supabase RLS synced" : "Preview mode"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5">
          <Link
            href="/onboarding?retake=1"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
          >
            <RotateCcw className="h-4 w-4" />
            Retake Adaptive Diagnostic
          </Link>

          {mode === "live" && email ? (
            <form action={signOut}>
              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink-secondary transition active:scale-[0.99]"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </form>
          ) : (
            <Link
              href="/login"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white transition active:scale-[0.99]"
            >
              <LogIn className="h-4 w-4" />
              Sign in with Supabase
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
