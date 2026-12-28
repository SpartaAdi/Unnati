/**
 * How he sees himself: the 20 statements of the Mini-IPIP (Donnellan and others, 2006), in the public domain at
 * ipip.ori.org. Five scales and not a type, because a type can't show that something moves.
 */
import { addDays, type LocalDate } from "../day";
import type { RecordOf } from "../records";

export const TRAITS = {
  outgoing: { name: "Outgoing", low: "Quiet, better with few people", high: "Easy with people, also new ones" },
  warm: { name: "Warm", low: "Keeps to himself what others feel", high: "Feels with others" },
  disciplined: { name: "Disciplined", low: "Goes by the moment", high: "Gets things done, in order" },
  calm: { name: "Calm", low: "Moods come fast", high: "Stays relaxed" },
  curious: { name: "Curious", low: "Likes what is practical", high: "Likes ideas, and imagines a lot" },
} as const;
export type Trait = keyof typeof TRAITS;
export const TRAIT_KEYS = Object.keys(TRAITS) as Trait[];
export const isTrait = (value: unknown): value is Trait => TRAIT_KEYS.includes(value as Trait);
export type TraitScores = Record<Trait, number>;
/** A plan works on two of them at most. */
export const MOST_GOALS = 2;

export const HOW_MUCH = ["Not me at all", "Rather not me", "In between", "Rather me", "Exactly me"] as const;

/** In the order they were published. `counts` -1: a yes speaks against it. */
export const STATEMENTS: { text: string; trait: Trait; counts: 1 | -1 }[] = [
  { text: "I am the life of the party.", trait: "outgoing", counts: 1 },
  { text: "I sympathize with others' feelings.", trait: "warm", counts: 1 },
  { text: "I get chores done right away.", trait: "disciplined", counts: 1 },
  { text: "I have frequent mood swings.", trait: "calm", counts: -1 },
  { text: "I have a vivid imagination.", trait: "curious", counts: 1 },
  { text: "I don't talk a lot.", trait: "outgoing", counts: -1 },
  { text: "I am not interested in other people's problems.", trait: "warm", counts: -1 },
  { text: "I often forget to put things back in their proper place.", trait: "disciplined", counts: -1 },
  { text: "I am relaxed most of the time.", trait: "calm", counts: 1 },
  { text: "I am not interested in abstract ideas.", trait: "curious", counts: -1 },
  { text: "I talk to a lot of different people at parties.", trait: "outgoing", counts: 1 },
  { text: "I feel others' emotions.", trait: "warm", counts: 1 },
  { text: "I like order.", trait: "disciplined", counts: 1 },
  { text: "I get upset easily.", trait: "calm", counts: -1 },
  { text: "I have difficulty understanding abstract ideas.", trait: "curious", counts: -1 },
  { text: "I keep in the background.", trait: "outgoing", counts: -1 },
  { text: "I am not really interested in others.", trait: "warm", counts: -1 },
  { text: "I make a mess of things.", trait: "disciplined", counts: -1 },
  { text: "I seldom feel blue.", trait: "calm", counts: 1 },
  { text: "I do not have a good imagination.", trait: "curious", counts: -1 },
];

type Row = RecordOf<"traits">;
const isAnswer = (value: unknown) => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 5;

/** From 1 to 5, each the middle of its four. Null while one is missing. */
export function traitScores(answers: Row["answers"]): TraitScores | null {
  if (answers?.length !== STATEMENTS.length || !answers.every(isAnswer)) return null;
  return Object.fromEntries(
    TRAIT_KEYS.map((trait) => {
      const mine = STATEMENTS.flatMap((s, i) => (s.trait === trait ? [s.counts === 1 ? answers[i]! : 6 - answers[i]!] : []));
      return [trait, mine.reduce((a, b) => a + b, 0) / mine.length];
    }),
  ) as TraitScores;
}

const inOrder = (a: Row, b: Row) => a.local_date.localeCompare(b.local_date) || Date.parse(a.created_at) - Date.parse(b.created_at);
/** Every full round, the oldest first. */
export const rounds = (rows: Row[]): { date: LocalDate; scores: TraitScores }[] =>
  [...rows].sort(inOrder).flatMap((r) => {
    const scores = traitScores(r.answers);
    return scores ? [{ date: r.local_date, scores }] : [];
  });

const GOES_ON = 14;
/** The round he began and has not finished. An old one is not him any more. */
export function openRound(rows: Row[], today: LocalDate): Row | null {
  const last = [...rows].sort(inOrder).at(-1);
  return last && !traitScores(last.answers) && last.local_date > addDays(today, -GOES_ON) ? last : null;
}

const AGAIN = 30;
export const traitsDue = (rows: Row[], today: LocalDate): boolean => {
  const last = rounds(rows).at(-1);
  return !last || last.date <= addDays(today, -AGAIN);
};
