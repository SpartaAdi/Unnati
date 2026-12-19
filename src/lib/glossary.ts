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
  "2-Hour Mood Check": {
    title: "2-Hour Mood Check",
    meaning: "A 2-tap snapshot of whether you feel Positive or Negative right now.",
    whyItMatters: "Catching mood shifts every couple of hours stops bad days from snowballing.",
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
  "Tomorrow's 1 Rule": {
    title: "Tomorrow's 1 Rule",
    meaning: "One concrete sentence pinned to the top of Today for tomorrow morning.",
    whyItMatters: "One clear rule beats a vague wish to 'be calmer tomorrow.'",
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
