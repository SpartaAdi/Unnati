/**
 * Turns what someone wrote into one plain line of words that phrase lists can be matched on.
 * English, Hinglish (Hindi in Latin letters) and Hindi. Sentence ends become "|".
 */
const SPELLINGS: Record<string, string> = {
  nahin: "nahi", nhi: "nahi", nai: "nahi", naheen: "nahi", nahee: "nahi",
  bohot: "bahut", bahot: "bahut", bhot: "bahut", bohut: "bahut", bhaut: "bahut",
  accha: "acha", achha: "acha", acchha: "acha", achcha: "acha", achhaa: "acha", acchi: "achi", achhi: "achi",
  hu: "hoon", hun: "hoon", hoo: "hoon", hon: "hoon",
  rha: "raha", rahaa: "raha", rhi: "rahi", rhe: "rahe",
  kyon: "kyun", kyu: "kyun", kyoon: "kyun",
  mei: "mein", mai: "main", kuchh: "kuch", kch: "kuch", yar: "yaar",
  dimaag: "dimag", dimaagh: "dimag", gusse: "gussa", gusa: "gussa",
  jhagra: "jhagda", jhagde: "jhagda", ladayi: "ladai", ladaai: "ladai",
  shant: "shaant", santi: "shanti", galath: "galat", ghalat: "galat",
  didnt: "didn't", dont: "don't", doesnt: "doesn't", couldnt: "couldn't", cant: "can't", wasnt: "wasn't",
  isnt: "isn't", wont: "won't", wouldnt: "wouldn't", shouldve: "should've", havent: "haven't", im: "i'm",
};

const JOINED: [RegExp, string][] = [
  [/\b(did|do|does|could|was|were|is|are|would|should|have|has|had) not\b/g, "$1n't"],
  [/\bcannot\b|\bcan not\b/g, "can't"],
  [/\bwill not\b/g, "won't"],
  [/\bi am\b/g, "i'm"],
];

/** Small words that only add stress, and would break up a phrase: "kuch bhi nahi bola", "I just didn't say it". */
const FILLERS = new Set("hi bhi toh ही भी तो just actually literally basically um uh even".split(" "));

/** Hindi can be typed in more than one way. This leaves one. */
const oneSpelling = (text: string) => text.normalize("NFKC").replace(/ँ/g, "ं").replace(/़/g, "");

export function plain(text: string): string {
  let line = oneSpelling(text)
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'");
  for (const [from, to] of JOINED) line = line.replace(from, to);
  const words = line
    .replace(/[.!?।;\n]+/g, " | ")
    .replace(/[^\p{L}\p{M}\p{N}'|]+/gu, " ")
    .split(" ")
    .filter((word) => word && word !== "'" && !FILLERS.has(word))
    .map((word) => SPELLINGS[word] ?? word);
  return ` ${words.join(" ")} `;
}

export interface Phrase {
  find: RegExp;
  weight: number;
}

/**
 * "cut _ off=3, frustrat~" and so on. `~` ends a word early, `_` is up to two words of any kind,
 * `=3` is the weight (2 if not given). At the end, `!up/off` means not followed by one of these words,
 * and `.` means the sentence ends here.
 */
export function phrases(list: string): Phrase[] {
  return oneSpelling(list)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [phrase, weight] = item.split("=");
      const source = phrase
        .trim()
        .split(/\s+/)
        .filter((word) => !FILLERS.has(word))
        .map((word) => {
          if (word === "_") return "(?:[^ |]+ ){0,2}";
          if (word === ".") return "(?=\\||$)";
          if (word.startsWith("!")) return `(?!(?:${word.slice(1).split("/").join("|")}) )`;
          const either = word.split("/").map((w) => (w.endsWith("~") ? `${w.slice(0, -1)}[^ ]*` : w));
          return `(?:${either.join("|")}) `;
        })
        .join("");
      return { find: new RegExp(`(?<= )${source}`, "gu"), weight: Number(weight ?? 2) };
    });
}
