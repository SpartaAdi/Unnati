/** What the app says and offers. All of it is on the device, so it works offline and costs nothing. */
export type Side = "good" | "tough";
export type Place = "work" | "home";
export type Choice = "say" | "do" | "let_go";

export const FEELINGS = {
  good: ["Calm", "Steady", "Grounded", "Focused", "Clear", "Confident", "Grateful", "Energized", "Content", "Relieved"],
  tough: ["Frustrated", "Overthinking", "Anxious", "Insecure", "Irritable", "Drained", "Overwhelmed", "Restless", "Defensive", "Low"],
} as const;
export type Feeling = (typeof FEELINGS)[Side][number];

export const PATTERN_KEYS = [
  "unfair",
  "unheard",
  "off_plan",
  "held_back",
  "replaying",
  "criticised",
  "not_enough",
  "too_much",
  "tension",
  "worried",
] as const;
export type Pattern = (typeof PATTERN_KEYS)[number];

export interface Play {
  /** Short name, for lists. */
  name: string;
  /** The first line after he has written. */
  heard: string;
  /** One question that parts the facts from the story. */
  ask: string;
  /** Calm sentences he could really say. */
  say: [string, string];
  /** One small action. */
  action: string;
  /** Which way out is offered first, until his own entries show better. */
  first: Choice;
  /** The plan for next time: "If this, then I ...". */
  when: string;
  then: string;
  /** The feeling to move from and to, and the belief behind it. */
  shift: { from: string; to: string };
  belief: { from: string; to: string };
  /** The feeling to suggest when none was named. */
  feeling: Feeling;
}

export const PLAYBOOK: Record<Pattern, Play> = {
  unfair: {
    name: "Unfair",
    heard: "Something felt unfair.",
    ask: "What is the one fact you could say out loud?",
    say: ["I see this differently. Can I share my side?", "This didn't feel fair to me. Can we look at it together?"],
    action: "Write down only the facts, then ask for ten minutes to talk.",
    first: "say",
    when: "something feels unfair",
    then: "ask one calm question before deciding what it means",
    shift: { from: "Resentful", to: "Steady" },
    belief: { from: "People are against me.", to: "I can ask for what is fair, calmly." },
    feeling: "Frustrated",
  },
  unheard: {
    name: "Not heard",
    heard: "You weren't heard.",
    ask: "What is the one point you want them to get?",
    say: ["Let me finish this point, then I want your view.", "I don't think I explained it well. Can I try once more?"],
    action: "Send the point in three short lines.",
    first: "say",
    when: "someone cuts me off or won't agree",
    then: "pause, and say: let me finish this point",
    shift: { from: "Frustrated", to: "Grounded" },
    belief: { from: "If they don't agree, I failed.", to: "My job is to be clear. They can decide." },
    feeling: "Frustrated",
  },
  off_plan: {
    name: "Off plan",
    heard: "It didn't go to plan.",
    ask: "What part is still in your hands?",
    say: ["This has changed. Here is what I suggest now.", "That isn't what I expected. What can we do from here?"],
    action: "Pick the next small step, and do only that.",
    first: "do",
    when: "a plan falls apart",
    then: "ask: what can I still do today?",
    shift: { from: "Out of control", to: "Flexible" },
    belief: { from: "It has to go my way.", to: "I can handle it when things change." },
    feeling: "Frustrated",
  },
  held_back: {
    name: "Kept it in",
    heard: "You kept it in.",
    ask: "What would you have said, in one sentence?",
    say: [
      "I've been thinking about what you said earlier. Can we talk for five minutes?",
      "I didn't say this at the time, but it matters to me.",
    ],
    action: "Write the sentence now. Decide tomorrow whether to send it.",
    first: "say",
    when: "I notice I'm keeping something in",
    then: "say one calm sentence the same day",
    shift: { from: "Stuck", to: "Clear" },
    belief: { from: "Speaking up makes it worse.", to: "One calm sentence is enough." },
    feeling: "Low",
  },
  replaying: {
    name: "Replaying",
    heard: "It keeps replaying.",
    ask: "Is there anything left to do about it?",
    say: ["Something from earlier is still on my mind. Can we clear it up?", "Can I check what you meant earlier?"],
    action: "Write it all down for ten minutes, then close the page.",
    first: "let_go",
    when: "my mind replays something",
    then: "name it, breathe out slowly, and go back to what I was doing",
    shift: { from: "Overthinking", to: "Settled" },
    belief: { from: "If I think longer, I'll fix it.", to: "Thinking about it again won't solve it." },
    feeling: "Overthinking",
  },
  criticised: {
    name: "A comment stung",
    heard: "A comment stung.",
    ask: "What did they say, word for word?",
    say: [
      "What would you like to be different?",
      "I want the feedback. The way it was said was hard to hear.",
    ],
    action: "Keep the useful part. Cross out the rest.",
    first: "say",
    when: "someone is rude or critical",
    then: "soften my face and ask: what would you like to be different?",
    shift: { from: "Hurt", to: "Secure" },
    belief: { from: "Their words decide my worth.", to: "I take the useful part and leave the rest." },
    feeling: "Defensive",
  },
  not_enough: {
    name: "Self-doubt",
    heard: "You doubted yourself.",
    ask: "What have you already done that shows you can?",
    say: ["I'm still learning this. Can you walk me through it?", "I'd like to try. What does good look like?"],
    action: "Do the smallest piece of it for ten minutes.",
    first: "do",
    when: "I compare or doubt myself",
    then: "name one thing I have already done well",
    shift: { from: "Insecure", to: "Confident" },
    belief: { from: "I'm not good enough.", to: "I'm growing, and I have proof." },
    feeling: "Insecure",
  },
  too_much: {
    name: "Too much",
    heard: "It's too much at once.",
    ask: "What can wait until tomorrow?",
    say: ["I can do this today or that one. Which matters more?", "I'm at my limit today. Can we move this?"],
    action: "Pick one thing. Move the rest.",
    first: "do",
    when: "everything feels urgent",
    then: "write three things and start with one",
    shift: { from: "Overwhelmed", to: "Focused" },
    belief: { from: "I must do it all.", to: "One thing done well is enough." },
    feeling: "Overwhelmed",
  },
  tension: {
    name: "Tense",
    heard: "Things got tense between you.",
    ask: "What do you want to happen between the two of you?",
    say: ["I don't want to fight about this. Can we start again?", "I'm sorry for how I said it. Here is what I meant."],
    action: "Do one kind thing for them today.",
    first: "say",
    when: "a talk gets heated",
    then: "lower my voice and say: let's take ten minutes",
    shift: { from: "Irritable", to: "Warm" },
    belief: { from: "I have to win this.", to: "We matter more than this argument." },
    feeling: "Irritable",
  },
  worried: {
    name: "Worried",
    heard: "You're worried about what's next.",
    ask: "What is one step you can take today?",
    say: ["I'd like to talk through a risk before it grows.", "What would you do in my place?"],
    action: "Write the worry, and one thing you can do about it.",
    first: "do",
    when: "I worry about what may happen",
    then: "do one thing about it today",
    shift: { from: "Anxious", to: "Calm" },
    belief: { from: "Something will go wrong.", to: "I can handle what comes." },
    feeling: "Anxious",
  },
};

export const CHOICES: Record<Choice, string> = { say: "Say it", do: "Do one thing", let_go: "Let it go" };
export const CHOICE_KEYS = Object.keys(CHOICES) as Choice[];

export const STEP_KEYS = ["face", "breath", "move", "name", "thanks"] as const;
export type Step = (typeof STEP_KEYS)[number];
/** Thirty seconds each, anywhere, without anyone noticing. */
export const STEPS: Record<Step, { name: string; how: string }> = {
  face: { name: "Soften your face", how: "Unclench your jaw. Drop your shoulders. Breathe out slowly." },
  breath: { name: "Long breath out", how: "In for four. Out for six. Five times." },
  move: { name: "Stand and move", how: "Stand up, stretch, and walk for thirty seconds." },
  name: { name: "Name it", how: "Say to yourself: this is a feeling, and it will pass." },
  thanks: { name: "One thing right", how: "Think of one thing that is going right today." },
};

/** The 60-second reset, for letting go. */
export const RESET = [
  "This feeling is in me. I can look after it.",
  "I'm sorry I made myself carry it.",
  "I forgive myself for holding on.",
  "Thank you for what it showed me.",
  "I can let it go, and still speak up next time.",
];

export const isPattern = (value: unknown): value is Pattern => PATTERN_KEYS.includes(value as Pattern);
/** What brings a line of his plan up. In plans from before 28 December 2026 it stands in `from`. */
export const patternOf = ({ from, pattern }: { from: string; pattern?: Pattern | null }): Pattern | null =>
  isPattern(pattern) ? pattern : isPattern(from) ? from : null;
export const isStep = (value: unknown): value is Step => STEP_KEYS.includes(value as Step);
/** "If someone cuts me off, I pause, and say: let me finish this point." */
export function nextTime(pattern: Pattern): string {
  const { when, then } = PLAYBOOK[pattern];
  return `If ${when}, I ${then}${/[.?!]$/.test(then) ? "" : "."}`;
}
