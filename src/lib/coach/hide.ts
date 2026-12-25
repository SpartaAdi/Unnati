import { ALSO_WORDS, EVERYDAY, FAMILIES, OPENERS, PEOPLE, RATHER_WORDS, STAY } from "./names";
import { ENGLISH, FIRST_NAMES, HIS_KIND } from "./names.data";
import { CONTACT, OWN_PLACEHOLDER, PLACEHOLDER } from "./placeholders";

/*
 * Hides names, contacts and amounts on the device, before anything is sent, and puts them back in the answer.
 * It can't know every name. Me shows him what is left, and his own list catches the rest.
 * Import this file with `import()`: its lists are large.
 */

const split = (words: string) => words.trim().split(/\s+/);
const people = new Set([...PEOPLE, ...FAMILIES]);
const maybe = new Set(ALSO_WORDS);
const rather = new Set(RATHER_WORDS);
const both = new Set([...ALSO_WORDS, ...RATHER_WORDS]);
const first = new Set(split(FIRST_NAMES));
const always = new Set(EVERYDAY);
const words = new Set([...split(HIS_KIND), ...split(ENGLISH), ...EVERYDAY]);

const END = String.raw`(?![\p{L}\p{M}\p{N}])`;
const START = String.raw`(?<![\p{L}\p{M}\p{N}])`;

/** "Listens", "moved" and "tried" are forms of words that the lists know. */
function formsOf(word: string): string[] {
  const forms = [word];
  const cut = (end: string, ...instead: string[]) => {
    if (word.length > end.length + 2 && word.endsWith(end)) for (const i of instead) forms.push(word.slice(0, -end.length) + i);
  };
  cut("ies", "y");
  cut("ied", "y");
  cut("es", "", "e");
  cut("s", "");
  cut("ed", "", "e");
  cut("ing", "", "e");
  cut("ly", "", "le");
  cut("er", "", "e");
  cut("est", "", "e");
  cut("ness", "");
  const double = word.match(/^(.+)(.)\2(?:ed|ing|er)$/);
  if (double) forms.push(double[1] + double[2]);
  return forms;
}
const low = (word: string) => word.toLowerCase().replace(/['’]s$|['’]/g, "");
const isIn = (list: Set<string>, word: string) => formsOf(word).some((form) => list.has(form));

/** A word that says nothing about who or which firm it is. */
export function isOrdinary(word: string): boolean {
  const w = low(word);
  if (people.has(w)) return false;
  return both.has(w) || STAY.has(w) || isIn(words, w);
}

/** Words that only follow a person: "Khushi ne", "Rao ji", "Grace said". */
const AFTER_PERSON = new Set(
  split(`ne ji bhai bhaiya didi sir madam maam uncle aunty said says told asked called replied texted messaged pinged emailed shouted yelled
  ने जी भाई भैया दीदी सर मैडम`),
);
/** "Asha left", "Will joined", but not "Hope is" or "Mark it". */
const PAST = /^(?:\p{L}{2,}ed|left|took|came|went|sat|sent|made|gave|got|kept|ran|wrote|spoke|brought|bought|forgot|lost|won|met|cut|had|didnt|wasnt|has|never|always)$/u;
const BEFORE_PERSON = new Set(split("mr mrs ms miss dr shri smt"));

const DIGITS_AS_WORDS =
  "ek|do|teen|char|chaar|paanch|panch|chhe|che|saat|aath|nau|das|dus|gyarah|barah|pandrah|bees|pachees|tees|chalis|pachas|pachaas|saath|sau|hazaar|hazar|dhai|dedh|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|एक|दो|तीन|चार|पांच|पाँच|दस|बीस|पचास|सौ";
const UNIT = "k|lakhs?|lacs?|crores?|cr|millions?|mn|billions?|bn|thousand|लाख|करोड़|करोड|हजार|हज़ार";
/** After a coin, and in capitals, one letter is enough: "$1.2M", "12L", "18LPA". */
const LETTER = "lpa|l|m|b";
const COIN = String.raw`₹|€|£|(?:us|s|aed)?\$|(?:rs\.?|inr|usd|aed|sgd|eur|gbp)(?=\s?\d)`;
const COIN_AFTER = "rupees?|rupaye|rupay|dollars?|dirhams?|rs|inr|usd|aed|sgd|रुपये|रुपए|रुपया|डॉलर";
const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`;
const NOT_SPORT = String.raw`(?!\s*(?:steps?|runs?|race|walk|jog|km|marathon|this morning|today|yesterday))`;
const AMOUNT = new RegExp(
  [
    `(?:${COIN})\\s?${NUMBER}(?:\\s?(?:${UNIT}|${LETTER})${END})*`,
    `${START}${NUMBER}\\s?(?:${LETTER})\\s(?:${COIN_AFTER})${END}`,
    `${START}${NUMBER}\\s?(?:${UNIT})${END}(?:\\s(?:${COIN_AFTER})${END})?${NOT_SPORT}`,
    `${START}${NUMBER}\\s?(?:${COIN_AFTER})${END}`,
    `${START}(?:(?:${DIGITS_AS_WORDS})\\s){1,3}(?:lakhs?|crores?|million|billion|लाख|करोड़|करोड)${END}`,
  ].join("|"),
  "giu",
);
const AMOUNT_IN_CAPITALS = new RegExp(`${START}${NUMBER}\\s?(?:${LETTER.toUpperCase()})${END}`, "gu");
const DATE = /(?<!\d)\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}(?!\d)/g;
const LONG = /(?<![\d.])\d(?:,?\d){4,}(?!\d)/g;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Word {
  at: number;
  end: number;
  low: string;
  capital: boolean;
  /** Written with one, even where everything is. */
  large: boolean;
  opens: boolean;
}

/** The app's own placeholders, blanked out. What he puts between brackets himself is text like any other. */
const masked = (text: string) => text.replace(OWN_PLACEHOLDER, (m) => "\u0001".repeat(m.length));

/** Enough to see whether a word opens a sentence. All of it, for each word, would stop the app on a long text. */
const JUST_BEFORE = 40;
function justBefore(text: string, at: number): string {
  let end = at;
  while (end > 0 && /\s/.test(text[end - 1])) end--;
  const from = end - JUST_BEFORE;
  // The letter stands for what was cut off, so that nothing takes this for the start of the text.
  return (from > 0 ? `a${text.slice(from, end)}` : text.slice(0, end)) + text.slice(end, at);
}

/** The words of a text, with a capital only where it means something. */
function wordsOf(text: string): Word[] {
  const found: Word[] = [];
  const visible = masked(text);
  let from = 0;
  // Sentence by sentence, because one can be shouted, or have a capital on every word.
  for (const piece of visible.split(/(?<=[.!?।\n])/)) {
    const words = [...piece.matchAll(/\p{L}[\p{L}\p{M}\p{N}]*(?:['’][\p{L}\p{M}]+)*/gu)];
    const letters = piece.match(/\p{L}/gu)?.length ?? 0;
    const large = piece.match(/\p{Lu}/gu)?.length ?? 0;
    // Names have a capital anyway, so only the other words say whether every word got one.
    const usual = words.filter((w) => isOrdinary(w[0]));
    const titled = usual.filter((w) => /^\p{Lu}/u.test(w[0])).length;
    const loud = words.length >= 3 && (large > letters * 0.7 || (words.length >= 5 && usual.length >= 3 && titled >= usual.length * 0.8));
    for (const w of words) {
      const at = from + w.index;
      const before = justBefore(visible, at);
      const title = /(?:^|[^\p{L}])(?:mr|mrs|ms|dr|smt|st)\.\s*$/iu.test(before);
      const whole = w[0].replace(/['’]s$/i, "");
      found.push({
        at,
        end: at + whole.length,
        low: low(w[0]),
        capital: !loud && /^\p{Lu}/u.test(w[0]),
        large: /^\p{Lu}/u.test(w[0]),
        opens: !title && /(?:^|[.!?।:;\n…]["”’)]*|(?:^|\s)["“‘(]|\s[-–—•*]|[^\p{L}\p{M}\p{N}\s.,;:'"’”)\u0001&/-])\s*$/u.test(before),
      });
    }
    from += piece.length;
  }
  return found;
}

interface Span {
  at: number;
  end: number;
  /** What to know it by the next time: the parts of the name, in small letters. */
  parts: string[];
  person: boolean;
}

/** `known` are names wherever they stand, `taken` only with a capital: "I told Hope", then "Hope never listens". */
interface Names {
  known: Set<string>;
  taken: Set<string>;
}

function spansOf(text: string, { known, taken }: Names): Span[] {
  const all = wordsOf(text);
  const between = (a: Word, b: Word) => text.slice(a.end, b.at).replace(/^['’]s/i, "\u0001");
  const next = (i: number) => (all[i + 1] && /^\s+$/.test(between(all[i], all[i + 1])) ? all[i + 1] : undefined);
  const previous = (i: number) => (all[i - 1] && /^\.?\s+$/.test(between(all[i - 1], all[i])) ? all[i - 1] : undefined);

  const person = (w: Word, i: number) =>
    people.has(w.low) || both.has(w.low) || first.has(w.low) || AFTER_PERSON.has(next(i)?.low ?? "") || BEFORE_PERSON.has(previous(i)?.low ?? "");

  const single = all.map((w, i) => {
    if (w.low.length < 2) return false;
    if (known.has(w.low) || people.has(w.low)) return true;
    const marked = AFTER_PERSON.has(next(i)?.low ?? "") || BEFORE_PERSON.has(previous(i)?.low ?? "");
    if (STAY.has(w.low)) return false;
    if (w.large && taken.has(w.low)) return true;
    if (maybe.has(w.low)) return w.capital || marked;
    if (rather.has(w.low)) return marked || (w.capital && (!w.opens || PAST.test(next(i)?.low ?? "")));
    if (!w.capital) return marked && w.low.length > 2 && !isIn(words, w.low);
    // Inside a sentence a capital is a stronger sign than a word list: "the Harbour deal".
    return w.opens ? !isIn(words, w.low) : !isIn(always, w.low);
  });

  // Capitals that belong together, such as "Bright Path": hidden even when each word is an everyday one.
  const together = (a: number, b: number) =>
    /^(?:\s+|-)$/.test(between(all[a], all[b])) || (!people.has(all[b].low) && /^\s?&\s?$/.test(between(all[a], all[b])));
  const free = (w: Word) => w.capital && !STAY.has(w.low);
  const spans: Span[] = [];
  for (let i = 0; i < all.length; i++) {
    let last = i;
    while (all[last + 1] && free(all[last + 1]) && !all[last + 1].opens && together(last, last + 1)) last++;
    const pair = last > i && free(all[i]) && !all[i].opens;
    if (!single[i] && !pair) {
      // "Silver Oak called": the first word opens the sentence, so its capital says nothing by itself.
      const opener = all[i].opens && free(all[i]) && last > i && !person(all[i + 1], i + 1);
      if (!opener || OPENERS.has(all[i].low) || always.has(all[i].low) || /(?:ed|ing|ly)$/.test(all[i].low)) continue;
    }
    const part = all.slice(i, last + 1);
    spans.push({ at: part[0].at, end: part[part.length - 1].end, parts: part.map((w) => w.low), person: person(all[i], i) });
    i = last;
  }
  return spans;
}

const PLAIN: Record<string, string> = { contact: "that contact", amount: "the amount", number: "that number" };

export function hide(texts: string[], own: readonly string[]) {
  const originals = new Map<string, string>();
  const numbers = new Map<string, string>();
  const counts = { Person: 0, Name: 0 };
  const seen: Record<string, Set<string>> = { contact: new Set(), amount: new Set(), number: new Set() };
  const put = (kind: string) => (found: string) => {
    seen[kind].add(found);
    return `[${kind}]`;
  };

  /** One placeholder for a person or firm, whichever part of the name is used later. */
  const place = (parts: string[], person: boolean, written: string) => {
    const already = numbers.get(parts.join(" ")) ?? numbers.get(parts[0]);
    if (already) return already;
    const kind = person ? "Person" : "Name";
    const label = `[${kind} ${++counts[kind]}]`;
    for (const key of [parts.join(" "), ...parts]) if (!numbers.has(key) && !STAY.has(key)) numbers.set(key, label);
    const shown = person ? written.split(/\s+/)[0] : written;
    originals.set(label.toLowerCase(), shown.charAt(0).toUpperCase() + shown.slice(1));
    return label;
  };

  const mine = [...new Set(own.map((name) => name.normalize("NFC").trim()))]
    .filter((name) => /[\p{L}\p{N}]/u.test(name))
    .sort((a, b) => b.length - a.length);
  const mineAt = mine.length
    ? new RegExp(`${START}(?:${mine.map((name) => escape(name).replace(/\s+/g, "\\s+")).join("|")})${END}`, "giu")
    : null;

  const rough = texts.map((text) =>
    text
      .normalize("NFC")
      .replace(new RegExp(CONTACT.source, "giu"), (found) => (/^\d{1,4}([-/.])\d{1,2}\1\d{2,4}$/.test(found) ? put("number") : put("contact"))(found))
      .replace(DATE, put("number"))
      .replace(AMOUNT, put("amount"))
      .replace(AMOUNT_IN_CAPITALS, put("amount"))
      .replace(LONG, put("number")),
  );

  // First every name in every text, so that "zorvane" is known in the second text when the first said "Zorvane ji".
  const names: Names = { known: new Set(), taken: new Set() };
  for (const text of rough)
    for (const { parts, person } of spansOf(text, names))
      parts.forEach((part, i) => {
        if (!isOrdinary(part)) names.known.add(part);
        // Of a firm only the first word: "Silver Oak Systems" does not make every "Systems" a name.
        else if (person || (i === 0 && !isIn(always, part))) names.taken.add(part);
      });

  const hidden = rough.map((text) => {
    const cuts: { at: number; end: number; parts: string[]; person: boolean }[] = [];
    if (mineAt)
      for (const m of masked(text).matchAll(mineAt)) {
        const parts = m[0].toLowerCase().split(/\s+/);
        cuts.push({ at: m.index, end: m.index + m[0].length, parts, person: [people, both, first].some((l) => l.has(parts[0])) });
      }
    for (const span of spansOf(text, names))
      if (!cuts.some((c) => span.at < c.end && c.at < span.end)) cuts.push(span);
    let out = "";
    let from = 0;
    for (const cut of cuts.sort((a, b) => a.at - b.at)) {
      out += text.slice(from, cut.at) + place(cut.parts, cut.person, text.slice(cut.at, cut.end));
      from = cut.end;
    }
    return out + text.slice(from);
  });

  return {
    texts: hidden,
    /** The answer with the real names, or null when it speaks of someone who was never sent. */
    back(answer: string): string | null {
      let unknown = false;
      const text = answer.replace(new RegExp(PLACEHOLDER.source, "giu"), (found) => {
        const label = found.toLowerCase().replace(/^\[|\]$/g, "");
        if (label in PLAIN) return seen[label].size === 1 ? [...seen[label]][0] : PLAIN[label];
        const name = originals.get(`[${label}]`);
        if (name === undefined) unknown = true;
        return name ?? found;
      });
      return unknown ? null : text;
    },
  };
}
