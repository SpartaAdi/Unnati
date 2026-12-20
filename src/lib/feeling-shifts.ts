import { cleanText } from "@/lib/clean-text";
import type { FeelingShift, RfbaMap } from "@/types/database";

const STEP_BY_KEYWORD: { match: string[]; step: string }[] = [
  {
    match: ["frustrat", "anger", "angry", "irritat", "annoy", "mad"],
    step: "Drop shoulders, exhale slowly 3x, and wait 5 mins before replying.",
  },
  {
    match: ["anxi", "worr", "overthink", "spiral", "nervous", "fear", "panic"],
    step: "Name 3 things you see around you, then write the raw fact in 1 line.",
  },
  {
    match: ["overwhelm", "stress", "rush", "pressur", "busy", "tense"],
    step: "Pause for 60 seconds, pick just 1 next step, and mute other tabs.",
  },
  {
    match: ["drain", "tired", "exhaust", "burn", "fatigue", "numb"],
    step: "Step away from screens, drink a glass of water, and stretch your neck.",
  },
  {
    match: ["guilt", "shame", "blame", "regret", "self-critic", "doubt"],
    step: "Put one hand on your chest and say: I am learning, not failing.",
  },
  {
    match: ["restless", "impati", "agit", "stuck", "bore"],
    step: "Take 10 slow steps away from your chair and soften your jaw.",
  },
  {
    match: ["lone", "reject", "hurt", "sad", "disappoint", "disconnect"],
    step: "Take 3 deep belly breaths and message one trusted person hello.",
  },
  {
    match: ["defens", "trigger", "react", "fluster"],
    step: "Pause before speaking, unclench your hands, and ask one calm question.",
  },
];

const FALLBACK_STEP =
  "Unclench your jaw, exhale longer than you inhale 3x, then choose 1 calm move.";

export function suggestShiftStep(fromFeeling: string): string {
  const lower = fromFeeling.toLowerCase();
  const match = STEP_BY_KEYWORD.find((entry) =>
    entry.match.some((kw) => lower.includes(kw)),
  );
  return match?.step ?? FALLBACK_STEP;
}

export function resolveFeelingShifts(rfba: RfbaMap | null | undefined): FeelingShift[] {
  if (!rfba) return [];

  if (Array.isArray(rfba.feeling_shifts) && rfba.feeling_shifts.length > 0) {
    return rfba.feeling_shifts
      .map((item) => ({
        from: cleanText(item.from),
        to: cleanText(item.to),
        step: cleanText(item.step) || suggestShiftStep(item.from),
      }))
      .filter((item) => item.from || item.to);
  }

  const oldList = (rfba.old_feelings ?? []).map(cleanText).filter(Boolean);
  const newList = (rfba.new_feelings ?? []).map(cleanText).filter(Boolean);
  const count = Math.max(oldList.length, newList.length);

  const shifts: FeelingShift[] = [];
  for (let i = 0; i < count; i += 1) {
    const from = oldList[i] ?? "Tense";
    const to = newList[i] ?? newList[0] ?? "Calm";
    shifts.push({
      from,
      to,
      step: suggestShiftStep(from),
    });
  }
  return shifts;
}
