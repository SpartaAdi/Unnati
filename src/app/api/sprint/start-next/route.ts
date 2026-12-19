import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ArchivedSprint } from "@/types/database";

const VALID_PILLARS = ["Health", "Relationships", "Career", "Money"] as const;

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    nextPillar?: string;
    reviewBullets?: string[];
    day30Eq?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const nextPillar = VALID_PILLARS.includes(
    body.nextPillar as (typeof VALID_PILLARS)[number],
  )
    ? body.nextPillar!
    : "Health";

  const { data: profile, error: fetchError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError || !profile) {
    return NextResponse.json(
      { error: fetchError?.message ?? "Profile not found." },
      { status: 404 },
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const archivedEntry: ArchivedSprint = {
    sprint_number: profile.sprint_number ?? 1,
    pillar: profile.active_pillar ?? "General",
    start_date: profile.sprint_start_date ?? todayIso,
    end_date: todayIso,
    day1: profile.sprint_day1_snapshot ?? { hrcm_scores: profile.hrcm_scores },
    day30: {
      hrcm_scores: profile.hrcm_scores,
      eq_score: Number(body.day30Eq ?? 0),
      captured_at: new Date().toISOString(),
    },
    review_bullets: (body.reviewBullets ?? []).slice(0, 4),
  };

  const nextArchive = [archivedEntry, ...(profile.archived_sprints ?? [])];
  const nextSprintNumber = (profile.sprint_number ?? 1) + 1;

  const { data: updated, error } = await supabase
    .from("user_profiles")
    .update({
      sprint_number: nextSprintNumber,
      sprint_start_date: todayIso,
      active_pillar: nextPillar,
      archived_sprints: nextArchive,
      sprint_day1_snapshot: {
        hrcm_scores: profile.hrcm_scores,
        eq_score: Number(body.day30Eq ?? 0),
        captured_at: new Date().toISOString(),
      },
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: updated });
}
