import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sanitizeHrcmScores } from "@/lib/onboarding/validation";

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
    hrcmScores?: Record<string, unknown>;
    deeperPattern?: string;
    newBelief?: string;
    newAction?: string;
    healthRule?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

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

  const nextVersion = (profile.version ?? 1) + 1;
  const nextScores = sanitizeHrcmScores(body.hrcmScores ?? profile.hrcm_scores);
  const currentRfba = profile.rfba_map ?? {};

  const newBelief = body.newBelief?.trim();
  const newAction = body.newAction?.trim();
  const healthRule = body.healthRule?.trim();
  const deeperPattern = body.deeperPattern?.trim();

  const nextRfba = {
    ...currentRfba,
    new_beliefs: newBelief
      ? Array.from(new Set([newBelief, ...(currentRfba.new_beliefs ?? [])])).slice(0, 5)
      : currentRfba.new_beliefs,
    daily_actions: newAction
      ? Array.from(new Set([newAction, ...(currentRfba.daily_actions ?? [])])).slice(0, 5)
      : currentRfba.daily_actions,
    health_maintenance: healthRule || currentRfba.health_maintenance,
  };

  const nextRootBeliefs = deeperPattern
    ? Array.from(new Set([deeperPattern, ...(profile.root_beliefs ?? [])])).slice(0, 5)
    : profile.root_beliefs;

  const { data: updated, error: updateError } = await supabase
    .from("user_profiles")
    .update({
      version: nextVersion,
      hrcm_scores: nextScores,
      rfba_map: nextRfba,
      root_beliefs: nextRootBeliefs,
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const summary =
    deeperPattern ||
    "Weekly HRCM re-score and 30-Day Rewire Plan calibration approved.";

  await supabase.from("profile_evolution").insert({
    user_id: user.id,
    version: nextVersion,
    summary,
    hrcm_scores: nextScores,
    changes: {
      new_belief: newBelief ?? null,
      new_action: newAction ?? null,
      health_rule: healthRule ?? null,
    },
  });

  return NextResponse.json({ profile: updated, version: nextVersion });
}
