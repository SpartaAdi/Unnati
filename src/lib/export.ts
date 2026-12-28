/** A copy of everything he has here. It is made on the device and sent nowhere. */
import { ACTIVITIES, isActivity, lineOf } from "./coach/activities";
import { FACTS } from "./coach/areas";
import { ABILITIES, isAbility, levelsNow } from "./coach/abilities";
import { linesOf, PART_KEYS, PARTS } from "./coach/facts";
import { isPage } from "./coach/journal";
import { CHOICES, isPattern, PLAYBOOK } from "./coach/playbook";
import { PRACTICES } from "./coach/practice-lines";
import { PILLAR_KEYS, PILLARS } from "./coach/sprint";
import { rounds, TRAIT_KEYS, TRAITS } from "./coach/traits";
import { dateLabel, type LocalDate, localDate, timeLabel } from "./day";
import type { Pillar, RecordOf, TableName } from "./records";
import { isMeeting } from "./situations";

export type Saved = { [T in TableName]: RecordOf<T>[] };

const long = (day: LocalDate) => `${dateLabel(day)} ${day.split("-")[0]}`;
/** Further lines of the same entry stay under it. */
const under = (text: string, depth = 1) => text.trim().replace(/\n+/g, `\n${"  ".repeat(depth)}`);
const nameOf = (key: string) => (isAbility(key) ? ABILITIES[key].name : isPattern(key) ? PLAYBOOK[key].name : key);
const said = (thought: string, truer: string) => `${thought.replace(/\.$/, "")}. Truer: ${truer}`;
const list = <T,>(items: T[] | null | undefined, line: (item: T) => string | false | null | undefined): string[] =>
  (items ?? []).map(line).filter((l): l is string => !!l);

const CAME = { no: "No", partly: "Partly", yes: "Yes" };
const went = (s: RecordOf<"situations">) => [
  s.feared?.trim() && s.came_true && `  - It went as feared: ${CAME[s.came_true]}`,
  s.outcome?.trim() && `  - How it went: ${under(s.outcome, 2)}`,
];
const meeting = (s: RecordOf<"situations">) =>
  [`- Before a meeting, I feared: ${under(s.feared!)}`, ...went(s)].filter(Boolean).join("\n");

function entry(c: RecordOf<"mood_checks">, saved: Saved, timeZone: string): string {
  const time = isPage(c) ? "from my journal" : timeLabel(new Date(c.created_at), timeZone);
  const { pattern, place } = c.review ?? {};
  const head = c.is_private
    ? [time, "private"]
    : [time, c.side, c.emotion, pattern && nameOf(pattern), place && (place === "work" ? "at work" : "at home")];
  const first = `- ${head.filter(Boolean).join(", ")}${c.note?.trim() ? `: ${under(c.note)}` : ""}`;
  const after = saved.situations
    .filter((s) => s.mood_check_id === c.id)
    .flatMap((s) => [
      s.choice && `  - ${CHOICES[s.choice]}${s.words?.trim() ? `: ${under(s.words, 2)}` : ""}`,
      s.feared?.trim() && `  - I feared: ${under(s.feared, 2)}`,
      ...went(s),
    ]);
  const back = c.review?.back;
  if (back?.answer.trim() && !c.is_private) after.unshift(`  - ${back.question} ${under(back.answer, 2)}`);
  return [first, ...after].filter(Boolean).join("\n");
}

const DONE = { full: " Done.", small: " Done, the small version.", no: "" };
const facts = (days: Partial<Record<Pillar, number | null>> | undefined) =>
  PILLAR_KEYS.flatMap((key) => (days?.[key] == null ? [] : [`${FACTS[key].row}: ${days[key]} of 7`]));

function day(date: LocalDate, saved: Saved, timeZone: string): string {
  const that = <T extends { local_date: LocalDate }>(rows: T[]) => rows.filter((r) => r.local_date === date);
  const cards = that(saved.daily_cards).flatMap((c) => [
    c.focus?.trim() && `One thing: ${under(c.focus)}${DONE[c.task_done ?? "no"]}`,
    c.practice && `Practice: ${PRACTICES[c.practice]}${c.practice_done ? " Done." : ""}`,
  ]);
  const lines = [
    ...that(saved.mood_checks).map((c) => entry(c, saved, timeZone)),
    ...that(saved.situations).filter(isMeeting).map(meeting),
    ...list(that(saved.good_things), (g) => g.note?.trim() && `- Good thing: ${under(g.note)}`),
    ...list(that(saved.wins), (w) => w.note?.trim() && `- Win: ${under(w.note)}`),
    ...list(
      that(saved.activities),
      (a) => isActivity(a.activity) && `- Did: ${ACTIVITIES[a.activity].name}.${a.lighter === null ? "" : a.lighter ? " Lighter after it." : " The same after it."}`,
    ),
    ...list(that(saved.evenings), (e) => e.note?.trim() && `- The day: ${under(e.note)}`),
    ...list(that(saved.talk), (t) => t.answer?.trim() && `- ${t.question ?? "More about me"} ${under(t.answer)}`),
    ...that(saved.profiles).flatMap((p) => [
      p.pillar_scores && `- The four areas: ${[PILLAR_KEYS.map((key) => `${PILLARS[key].name} ${p.pillar_scores![key]}`).join(", "), ...facts(p.pillar_scores.days)].join(". ")}`,
    ]),
  ];
  const parts = [cards.filter(Boolean).join("\n"), lines.filter(Boolean).join("\n")].filter(Boolean);
  return parts.length ? [`## ${long(date)}`, ...parts].join("\n\n") : "";
}

function plans(sprints: Saved["sprints"]): string {
  const all = [...sprints].reverse().map((s) => {
    const head = [s.pillar && PILLARS[s.pillar].name, s.starts_on && `from ${long(s.starts_on)}`].filter(Boolean).join(", ");
    const lines = (s.feeling_shifts ?? []).flatMap((shift, i) => {
      const belief = s.belief_shifts?.[i];
      return [
        `- ${nameOf(shift.from)}: ${under(shift.how)}`,
        belief?.from.trim() && `  - ${said(belief.from, belief.to)}`,
        isActivity(shift.activity) && `  - To feel better: ${ACTIVITIES[shift.activity].name}. ${lineOf({ activity: shift.activity, todo: shift.todo ?? null })}`,
      ];
    });
    return [`${head}: ${s.result ?? ""}`, ...lines].filter(Boolean).join("\n");
  });
  return all.length ? `## My 30 days\n\n${all.join("\n\n")}` : "";
}

function levels(saved: Saved, today: LocalDate): string {
  const mine = levelsNow({
    settings: saved.app_settings[0],
    sprint: saved.sprints.findLast((s) => s.status === "active") ?? null,
    proofs: saved.proofs,
    checks: saved.mood_checks,
    today,
  });
  const lines = mine.map(({ ability, level }) => `- ${ABILITIES[ability].name}: level ${level}. ${ABILITIES[ability].levels[level - 1]}.`);
  return lines.length ? `## My levels\n\n${lines.join("\n")}` : "";
}
function personality(saved: Saved["traits"]): string {
  const now = rounds(saved).at(-1);
  return now ? `## How I see myself, 1 to 5\n\n${TRAIT_KEYS.map((t) => `- ${TRAITS[t].name}: ${Math.round(now.scores[t] * 10) / 10}`).join("\n")}` : "";
}

/** Line by line, as he sees it. */
function profile(saved: Saved["facts"]): string {
  const lines = linesOf(saved);
  const parts = PART_KEYS.flatMap((part) => {
    const all = [...lines[part].now, ...lines[part].before].map((f) => {
      const line = f.more ? said(f.line!, f.more.truer) : f.line!.trim();
      return `- ${line}${f.until ? ` (until ${long(f.until)})` : f.mine ? "" : " (new)"}`;
    });
    return all.length ? [`### ${PARTS[part].title}`, all.join("\n")] : [];
  });
  return parts.length ? ["## My profile", ...parts].join("\n\n") : "";
}

const about = (settings: Saved["app_settings"]): string => (settings[0]?.memory?.trim() ? `## About me\n\n${settings[0].memory.trim()}` : "");

/** To read: what he told about himself and his plans first, then every day, the newest first. */
export function asText(saved: Saved, timeZone: string, now: Date): string {
  const { app_settings, sprints, ...daily } = saved;
  const dates = [...new Set(Object.values(daily).flatMap((rows) => rows.map((r) => r.local_date)))].sort().reverse();
  const body = [about(app_settings), profile(saved.facts), personality(saved.traits), levels(saved, localDate(now, timeZone)), plans(sprints), ...dates.map((date) => day(date, saved, timeZone))].filter(Boolean);
  return `${["# Unnati", `Copied on ${long(localDate(now, timeZone))}`, ...(body.length ? body : ["Nothing written yet."])].join("\n\n")}\n`;
}

/** Every record as it is saved, for another app. */
export const asData = (saved: Saved, now: Date): string =>
  JSON.stringify({ app: "Unnati", copied_at: now.toISOString(), records: saved }, null, 2);
