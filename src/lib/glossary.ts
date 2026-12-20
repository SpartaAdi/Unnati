export interface GlossaryEntry {
  title: string;
  meaning: string;
  whyItMatters: string;
  example: string;
}

export const GLOSSARY = {
  HRCM: {
    title: "Your 4 Life Pillars (HRCM)",
    meaning: "A simple check of Health, Relationships, Career, and Money from 0 to 10.",
    whyItMatters: "Low energy in one pillar quietly spills stress into the other three.",
    example: "Poor sleep (Health) makes normal feedback feel harsh at work (Career).",
  },
  Trigger: {
    title: "Trigger",
    meaning: "A moment, person, or thought that sparks a sudden emotional spike.",
    whyItMatters: "Spotting triggers early lets you pause before reacting on autopilot.",
    example: "Seeing a short 'Call me' text and immediately feeling chest tightness.",
  },
  "Fact vs. Story": {
    title: "Fact vs. Story",
    meaning: "Splitting what actually happened from the fear narrative your mind adds.",
    whyItMatters: "Facts are usually calm and solvable; stories cause most of the suffering.",
    example: "Fact: Reply took 4 hours. Story: They are angry at my work.",
  },
  "Resistance Cup": {
    title: "Resistance Cup",
    meaning: "The daily buildup of fighting reality, complaining, or wishing things were different.",
    whyItMatters: "When the cup fills up, tiny inconveniences trigger big reactions.",
    example: "Saying 'Yes' to a busy afternoon drops tension before you start.",
  },
  "Reference Stacking": {
    title: "Reference Stacking",
    meaning: "Collecting small real-life proofs that you handled something well.",
    whyItMatters: "Your brain trusts lived evidence far more than forced affirmations.",
    example: "Logging 'Paused for 3 breaths before replying' as tonight's small win.",
  },
  "Mood Check": {
    title: "Mood Check",
    meaning: "A 2-tap snapshot of whether you feel Positive or Negative right now.",
    whyItMatters: "Catching mood shifts every few hours stops bad days from snowballing.",
    example: "Tap Negative → Tense → do a 15-second shoulder drop and slow exhale.",
  },
  "30-Day Rewire Plan": {
    title: "30-Day Rewire Plan",
    meaning: "One focused monthly map linking your Result, Feelings, Beliefs, and Daily Actions.",
    whyItMatters: "Focusing on one pillar for 30 days beats juggling ten goals at once.",
    example: "Result: Calm Sunday money check. Action: 5-min glance after coffee.",
  },
  "60-Sec Reset": {
    title: "60-Sec Reset",
    meaning: "A quick pause to release guilt, blame, and body tension in under a minute.",
    whyItMatters: "Clearing old friction frees your energy for the next calm decision.",
    example: "Exhale slowly, own your part, let the rest go, move forward light.",
  },
  "Today's 1 Focus": {
    title: "Today's 1 Focus",
    meaning: "One small rule from last night's check-in to practice today.",
    whyItMatters: "One clear focus beats trying to fix ten habits at once.",
    example: "Take one quiet hour before opening messages.",
  },
  "Tomorrow's 1 Rule": {
    title: "Today's 1 Focus",
    meaning: "One small rule from last night's check-in to practice today.",
    whyItMatters: "One clear focus beats trying to fix ten habits at once.",
    example: "Take one quiet hour before opening messages.",
  },
  "Blind Spot": {
    title: "Blind Spot",
    meaning: "A recurring habit or excuse that feels normal to you while quietly costing energy.",
    whyItMatters: "Naming a blind spot instantly reduces its pull over your choices.",
    example: "Calling busyness 'progress' while avoiding the one awkward conversation.",
  },
  "Root Belief": {
    title: "Root Belief",
    meaning: "A quiet inner rule running underneath your stress reactions.",
    whyItMatters: "Updating the rule fixes dozens of surface habits at once.",
    example: "'Rest must be earned by perfection' drives late-night overworking.",
  },
  "Say Yes Today": {
    title: "Say Yes Today",
    meaning: "A morning commitment to meet today as it is without fighting reality.",
    whyItMatters: "Dropping resistance early lowers frustration all day long.",
    example: "Accepting a packed schedule calmly instead of spiraling about it.",
  },
  "Evidence Win": {
    title: "Evidence Win",
    meaning: "One real moment today where you acted slightly steadier than your old habit.",
    whyItMatters: "Small wins prove your new belief is already becoming real.",
    example: "Held a clear boundary without over-explaining.",
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryTerm = keyof typeof GLOSSARY;

const LOCAL_PAGE_HELP: Record<string, string[]> = {
  today: [
    "Focus on the single open card for this time of day.",
    "Use the center + button anytime to log a quick 2-tap Mood Check.",
    "Tap Done when finished so completed habits tuck neatly into green pills.",
  ],
  blueprint: [
    "Blueprint holds your active 30-day focus pillar and Rewire Plan.",
    "Pair each Feeling Shift with its 30-sec step when tension pops up.",
    "Edit your plan anytime from Me so it stays realistic.",
  ],
  trends: [
    "Trends turns your mood checks into calm weekly patterns over time.",
    "Re-score your 4 Life Pillars every Sunday inside Weekly Review.",
    "Look for gentle direction, never perfection.",
  ],
  me: [
    "Me holds your personal dossier, 3-level growth roadmap, and settings.",
    "Tap Appearance to switch Light, Dark, or System mode anytime.",
    "Open Reminders inside Settings to manage your mood check schedule.",
  ],
};

/**
 * Answers glossary and "what is this page/card for?" questions locally (zero AI cost).
 */
export function matchLocalHelpAnswer(
  question: string,
  pageTitle?: string,
): string[] | null {
  const q = question.trim().toLowerCase();
  if (!q) return null;

  if (
    q.includes("what is this page") ||
    q.includes("what is this tab") ||
    q.includes("what is this card") ||
    q.includes("how does this page") ||
    q.includes("what am i supposed to do")
  ) {
    const key = (pageTitle ?? "today").toLowerCase();
    for (const [pageKey, bullets] of Object.entries(LOCAL_PAGE_HELP)) {
      if (key.includes(pageKey)) return bullets;
    }
    return LOCAL_PAGE_HELP.today;
  }

  for (const [rawKey, entry] of Object.entries(GLOSSARY)) {
    const k = rawKey.toLowerCase();
    const title = entry.title.toLowerCase();
    const firstWord = k.split(" ")[0];
    const matchesTerm =
      q.includes(k) ||
      q.includes(title) ||
      (k === "hrcm" && (q.includes("life pillar") || q.includes("pillar"))) ||
      (k === "today's 1 focus" &&
        (q.includes("1 focus") || q.includes("daily focus") || q.includes("rule"))) ||
      (k === "mood check" && q.includes("mood")) ||
      (k === "30-day rewire plan" && (q.includes("rewire") || q.includes("blueprint"))) ||
      (firstWord.length >= 6 && q.includes(firstWord));

    if (
      matchesTerm &&
      (q.includes("what") ||
        q.includes("mean") ||
        q.includes("explain") ||
        q.includes("define") ||
        q.includes("why") ||
        q.length <= 36)
    ) {
      return [
        entry.meaning,
        `Why it matters: ${entry.whyItMatters}`,
        `Example: ${entry.example}`,
      ];
    }
  }

  return null;
}
