/**
 * What he wants to get better at: eight abilities, each with five levels that say what someone does, not how good
 * he is. Levels are counted from his own days each time. The AI points to a moment, the app counts.
 */
import { addDays, type LocalDate, weekday } from "../day";
import type { ContentOf, RecordOf } from "../records";
import { latestFirst } from "./journal";
import { isPattern, type Pattern } from "./playbook";
import { staysHere, WINDOW } from "./tally";

export type Level = 1 | 2 | 3 | 4 | 5;
export const TOP: Level = 5;
interface About {
  name: string;
  /** What it is, in one line. */
  what: string;
  levels: [string, string, string, string, string];
  /** For the 30-day plan without an AI. */
  how: string;
  belief: { from: string; to: string };
  /** One thing for a day, and what counts too: ten minutes or less. */
  tasks: [full: string, small: string][];
}

export const ABILITIES = {
  calm: {
    name: "Staying calm",
    what: "What happens between a feeling and your answer.",
    levels: [
      "It shows before I notice",
      "I notice it while it happens",
      "I pause before I answer",
      "I answer calmly on most hard days",
      "Also with people who get to me",
    ],
    how: "If I feel it rising, I breathe out slowly before I answer.",
    belief: { from: "If I don't react at once, I lose.", to: "A pause makes me stronger, not weaker." },
    tasks: [
      ["Count three breaths before you answer someone today.", "Take three slow breaths now."],
      ["Pick the talk today that could get tense, and write your first calm sentence for it.", "Say one calm sentence aloud, only to yourself."],
      ["Walk for 15 minutes without your phone.", "Stand up and walk for three minutes."],
    ],
  },
  let_go: {
    name: "Letting go",
    what: "How long something hard stays with you.",
    levels: ["It stays for days", "It stays a day", "It's gone by evening", "It's gone in an hour or two", "I keep what's useful and move on"],
    how: "If my mind replays something, I write it down once and go on.",
    belief: { from: "If I think longer, I'll fix it.", to: "Thinking about it again won't solve it." },
    tasks: [
      ["Write out what keeps coming back, for ten minutes. Then close the page.", "Write one sentence about it, and one thing you do next."],
      ["Do one thing with your hands for 20 minutes: cook, repair or clean something.", "Put one drawer in order."],
      ["Pick one thing from this week that is over, and don't bring it up today.", "Name one thing that is over."],
    ],
  },
  keep_going: {
    name: "Keeping going",
    what: "What you do after you have stopped.",
    levels: [
      "I stop and wait for the right moment",
      "I start again within a week",
      "I start again within two days",
      "On bad days I do the small version",
      "It's simply what I do",
    ],
    how: "If I miss a day, I do the small version the next day.",
    belief: { from: "If I can't do it fully, it doesn't count.", to: "Ten minutes today beat a perfect plan." },
    tasks: [
      ["Do the thing you have put off, for 25 minutes. Timer on, phone away.", "Do it for five minutes. Then you may stop."],
      ["Finish one thing you have started before you begin a new one.", "Do the next small step of it."],
      ["Decide when and where you will do one habit tomorrow, and put out what you need.", "Put one thing you need where you will see it."],
    ],
  },
  both_sides: {
    name: "Seeing both sides",
    what: "What you make of what happened.",
    levels: [
      "My first thought decides",
      "I see my story afterwards",
      "I part fact and story myself",
      "I look for their side first",
      "I find what a hard thing is good for",
    ],
    how: "If something hurts, I ask what else could be true.",
    belief: { from: "My first thought is what happened.", to: "My first thought is only a guess." },
    tasks: [
      ["Ask someone today: how do you see it? Then only listen.", "Ask one question before you give your view."],
      ["Take one hard moment and write two lines: what a camera saw, and what you made of it.", "Write only what a camera would have seen."],
      ["Think of someone who annoyed you, and write what their day may have been like.", "Write one other reason they may have had."],
    ],
  },
  speak_up: {
    name: "Speaking up",
    what: "How soon you say what matters to you.",
    levels: ["I keep it in", "I say it days later", "I say it the same day", "I say it in the moment, calmly", "Also when it's awkward"],
    how: "If something matters to me, I say one calm sentence the same day.",
    belief: { from: "Speaking up makes it worse.", to: "One calm sentence is enough." },
    tasks: [
      ["Say one thing today that you would normally keep in.", "Write the sentence you would say."],
      ["Ask for one thing you need, clearly and kindly.", "Write down what you want to ask for."],
      ["Give your view in one talk today, in one sentence, before anyone asks.", "Say in one talk: I see it a little differently."],
    ],
  },
  share: {
    name: "Choosing what I share",
    what: "Who hears what, and how much of it.",
    levels: ["I say it before I think", "I notice afterwards", "I sleep on it first", "I choose who, and how much", "Open and private, each where it fits"],
    how: "If I want to pour something out, I write it here first and sleep on it.",
    belief: { from: "Being open means telling everything.", to: "I can be open and still choose." },
    tasks: [
      ["Wait ten minutes before one message today, then read it again.", "Read one message twice before you send it."],
      ["In one talk today, ask two questions about them before you tell something about you.", "Ask one question about them first."],
      ["Decide for one topic who hears about it, and who doesn't.", "Name one thing that stays with you today."],
    ],
  },
  close: {
    name: "Staying close",
    what: "Who takes the first step between you and others.",
    levels: [
      "I wait for others",
      "I answer when they write",
      "I reach out once a week",
      "I ask how they are, and listen",
      "They know they can count on me",
    ],
    how: "If I think of someone, I write to them the same day.",
    belief: { from: "If they cared, they would call me.", to: "Someone has to go first. It can be me." },
    tasks: [
      ["Call one person you haven't spoken to for a while.", "Send them one line: I thought of you today."],
      ["Give someone at home 20 minutes today, with your phone in another room.", "Put the phone away for one meal."],
      ["Ask someone how they really are, and listen without solving it.", "Thank one person for something small."],
    ],
  },
  body: {
    name: "Caring for my body",
    what: "What your body gets from you in a normal week.",
    levels: ["Only when it hurts", "I start and stop", "Most weeks I keep to it", "Also in busy weeks", "It's part of my day"],
    how: "If the day gets full, I still move for ten minutes.",
    belief: { from: "I'll look after myself when there is time.", to: "Looking after myself is what gives me time." },
    tasks: [
      ["Move for 30 minutes today, in a way your body likes.", "Stretch or walk for five minutes."],
      ["Be in bed 30 minutes earlier tonight, screens off.", "Charge your phone outside the bedroom tonight."],
      ["Eat one meal today slowly, sitting down, with something fresh in it.", "Drink a glass of water now."],
    ],
  },
} as const satisfies Record<string, About>;
export type Ability = keyof typeof ABILITIES;
export const ABILITY_KEYS = Object.keys(ABILITIES) as Ability[];
export const isAbility = (value: unknown): value is Ability => ABILITY_KEYS.includes(value as Ability);
export const isLevel = (value: unknown): value is Level => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= TOP;
export const levelText = (ability: Ability, level: Level): string => ABILITIES[ability].levels[level - 1];

/** He has up to six, and two are in focus for 30 days. */
export const MOST_ABILITIES = 6;
export const IN_FOCUS = 2;

/** What each of the ten patterns asks for. */
export const PATTERN_ABILITY: Record<Pattern, Ability> = {
  unfair: "both_sides",
  unheard: "calm",
  off_plan: "keep_going",
  held_back: "speak_up",
  replaying: "let_go",
  criticised: "both_sides",
  not_enough: "keep_going",
  too_much: "body",
  tension: "calm",
  worried: "let_go",
};
/** Plans from before 28 December 2026 have a pattern where the ability stands now. */
export const abilityFor = (from: string | null | undefined): Ability | null =>
  isAbility(from) ? from : isPattern(from) ? PATTERN_ABILITY[from] : null;

type Plan = Pick<ContentOf<"sprints">, "feeling_shifts">;
/** The two of his plan, in its order. */
export const focusOf = (sprint: Plan | null | undefined): Ability[] => [
  ...new Set((sprint?.feeling_shifts ?? []).flatMap((s) => abilityFor(s.from) ?? [])),
];

/** Three moments, each on another day. */
export const NEEDED = 3;
const OFTEN = 3;
/** These speak of weeks: "most weeks", "once a week", "most hard days". One good week can't show them. */
const IN_WEEKS = new Set<string>(["calm4", "close3", "body3", "body4"]);
export const inWeeks = (ability: Ability, level: Level): boolean => IN_WEEKS.has(`${ability}${level}`);
const mondayOf = (date: LocalDate) => addDays(date, -((weekday(date) + 6) % 7));

type Check = RecordOf<"mood_checks">;
type Proof = RecordOf<"proofs">;
export interface Moment {
  proof: Proof & { level: Level };
  entry: Check;
}
export interface Standing {
  level: Level;
  /** How many of the three for the next level are there. */
  steps: number;
  needsCare: boolean;
  /** What counts, the newest first. */
  moments: Moment[];
}
interface His {
  proofs: Proof[];
  checks: Check[];
  today: LocalDate;
}

/**
 * Up by proof only, and never down. An entry he keeps here, made private or deleted shows nothing, and neither does
 * one he said no to. The day is the one the entry stands on now.
 */
export function standing(ability: Ability, { level: first, since }: { level: Level; since: LocalDate }, { proofs, checks, today }: His): Standing {
  const entries = new Map(checks.filter((c) => !staysHere(c)).map((c) => [c.id, c]));
  const all = proofs
    .flatMap((proof): Moment[] => {
      const entry = entries.get(proof.mood_check_id ?? "");
      if (proof.ability !== ability || proof.mine === false || !isLevel(proof.level) || !entry || entry.local_date > today) return [];
      return [{ proof: { ...proof, level: proof.level }, entry }];
    })
    .sort((a, b) => latestFirst(a.entry, b.entry));
  const counted = all.filter((m) => m.entry.local_date >= since);
  const stepsTo = (next: Level) =>
    new Set(
      counted.filter((m) => m.proof.level >= next).map((m) => (inWeeks(ability, next) ? mondayOf(m.entry.local_date) : m.entry.local_date)),
    ).size;

  let level = first;
  while (level < TOP && stepsTo((level + 1) as Level) >= NEEDED) level++;
  const lately = all.filter((m) => m.entry.local_date > addDays(today, -WINDOW));
  return {
    level: level as Level,
    steps: level < TOP ? stepsTo((level + 1) as Level) : 0,
    needsCare: lately.length >= OFTEN && lately.every((m) => m.proof.level < level),
    moments: all,
  };
}

export type AbilityNow = Standing & { ability: Ability; focus: boolean; since: LocalDate };
/** All of his, the two in focus first. */
export function levelsNow({
  settings,
  sprint,
  ...his
}: His & { settings: Pick<RecordOf<"app_settings">, "abilities"> | undefined; sprint: Plan | null }): AbilityNow[] {
  const mine = settings?.abilities ?? {};
  const focus = focusOf(sprint).filter((a) => mine[a]);
  return [...focus, ...ABILITY_KEYS.filter((a) => mine[a] && !focus.includes(a))].map((ability) => ({
    ability,
    focus: focus.includes(ability),
    since: mine[ability]!.since,
    ...standing(ability, mine[ability]!, his),
  }));
}
