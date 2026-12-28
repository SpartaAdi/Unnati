/** Places in his texts. His words are looked up there each time and never copied. */

/** Where he wrote it. `check` tells whether those words are still there. */
export interface Origin {
  table: "mood_checks" | "profiles" | "talk" | "app_settings";
  id: string;
  from: number;
  to: number;
  check: string;
}

/** Short, and enough to see that the words have changed. */
function checksum(text: string): string {
  let sum = 2_166_136_261;
  for (const char of text) sum = Math.imul(sum ^ char.codePointAt(0)!, 16_777_619);
  return (sum >>> 0).toString(36);
}
const SHORTEST = 3;

/** Where these words stand in what he wrote, or null: apart from spaces, capitals and quote marks they must be the same. */
export function originOf(words: string, { table, id, text }: { table: Origin["table"]; id: string; text: string }): Origin | null {
  const wanted = words.trim();
  if ([...wanted].length < SHORTEST) return null;
  const pattern = wanted
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/['’‘]/g, "['’‘]")
    .replace(/["“”]/g, '["“”]')
    .replace(/\s+/g, "\\s+");
  const at = new RegExp(pattern, "iu").exec(text);
  return at && { table, id, from: at.index, to: at.index + at[0].length, check: checksum(at[0]) };
}

/** The words that stand there, or null once they have changed. */
export function wordsAt({ from, to, check }: Origin, text: string | null | undefined): string | null {
  const words = text?.slice(from, to);
  return words && checksum(words) === check ? words : null;
}

/** Where a sentence stops. */
const ENDS = ".!?।\n";
export const isEnd = (char: string): boolean => ENDS.includes(char);

/** The first sentence of a text, up to `most` characters. */
export function firstSentence(at: { table: Origin["table"]; id: string; text: string }, most: number): Origin | null {
  const { text } = at;
  const start = text.search(/\S/);
  if (start < 0) return null;
  let end = start;
  while (end < text.length && !isEnd(text[end])) end++;
  if (end < text.length && text[end] !== "\n") end++;
  const words = text.slice(start, end).trim();
  return words.length > most ? null : originOf(words, at);
}

const plain = (thought: string) => thought.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
/** The same thought, apart from capitals, spaces and marks. */
export const sameThought = (a: string, b: string): boolean => plain(a) === plain(b);
