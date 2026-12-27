/**
 * The feelings he can pick: the app's ten for each side, and the ones he added himself. His own are looked up
 * in his entries each time, so a deleted entry takes its word along.
 */
import type { RecordOf } from "../records";
import { FEELINGS, type Side } from "./playbook";
import { moments } from "./tally";

type Check = RecordOf<"mood_checks">;

/** Characters. It has to fit on a button. */
export const FEELING_ROOM = 40;
const IN_FRONT = 4;
const MOST_OWN = 10;

const plain = (word: string) => word.toLocaleLowerCase("en");
const same = (a: string) => (b: string) => plain(a) === plain(b);

/** What he has felt on this side, each word once, the newest first. */
function used(side: Side, checks: Check[]): { word: string; times: number }[] {
  const all = new Map<string, { word: string; times: number }>();
  const mine = moments(checks)
    .filter((c) => c.side === side && c.emotion && !c.is_private)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const { emotion } of mine) {
    const known = all.get(plain(emotion!));
    if (known) known.times++;
    else all.set(plain(emotion!), { word: FEELINGS[side].find(same(emotion!)) ?? emotion!, times: 1 });
  }
  return [...all.values()];
}

/** The four he uses most, then the rest of the app's, then his own. */
export function feelings(side: Side, checks: Check[]): string[] {
  const ten: readonly string[] = FEELINGS[side];
  const words = used(side, checks);
  const front = [...words].sort((a, b) => b.times - a.times).slice(0, IN_FRONT).map((f) => f.word);
  const own = words.map((f) => f.word).filter((word) => !ten.includes(word) && !front.includes(word));
  const room = MOST_OWN - front.filter((word) => !ten.includes(word)).length;
  return [...front, ...ten.filter((word) => !front.includes(word)), ...own.slice(0, room)];
}

/** His own word as it goes on the button. Dictation ends it with a full stop. Empty when there is no word in it. */
export function named(text: string, side: Side, checks: Check[]): string {
  const word = text.replace(/\s+/g, " ").replace(/^[\s.,;:!?।]+|[\s.,;:!?।]+$/g, "");
  const known = [...FEELINGS[side], ...used(side, checks).map((f) => f.word)].find(same(word));
  return known ?? word.charAt(0).toLocaleUpperCase("en") + word.slice(1);
}
