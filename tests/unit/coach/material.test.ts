import { describe, expect, it } from "vitest";
import { readAsk } from "@/lib/coach/asks";
import { dangerAsk, eveningAsk, eveningRead, goodAsk, type Material, maySend, profileAsk, speedAsk, stillThere, toughAsk, weekAsk } from "@/lib/coach/material";
import { check, did, situation } from "./make";

const DAY = "2026-12-21";
const words = { note: "He cut me off", created_at: "2026-12-21T06:00:00.000Z", is_private: false };
const all = (fields: Partial<Material> = {}): Material => ({
  checks: [],
  situations: [],
  sprint: null,
  cards: [],
  profiles: [],
  activities: [],
  talk: [],
  facts: [],
  about: null,
  reads: true,
  timeZone: "Asia/Kolkata",
  ...fields,
});

describe("what may be sent", () => {
  it("is every entry with words, however old", () => {
    expect(maySend(check(words))).toBe(true);
    expect(maySend(check({ ...words, created_at: "2025-01-01T00:00:00.000Z" }))).toBe(true);
  });
  it.each<[string, ReturnType<typeof check>]>([
    ["it is private", check({ ...words, is_private: true })],
    ["he keeps it here", check(words, { kept: true })],
    ["the AI saw danger", check(words, { danger: "yes" })],
    ["he said it was not danger", check(words, { danger: "no" })],
    ["there are no words", check({ ...words, note: "  " })],
    ["it is a tap without words", check({ ...words, note: null })],
    ["the word list has learned since", check({ ...words, note: "I want to end my life" })],
  ])("is not one when %s", (_, entry) => expect(maySend(entry)).toBe(false));
});

describe("one entry", () => {
  const sprint = {
    pillar: "career",
    starts_on: "2026-12-20",
    feeling_shifts: [{ from: "unheard", to: "Grounded", how: "If I'm cut off, I finish." }],
  } as Material["sprint"];
  it("goes with what the app knows, and nothing that says who or when", () => {
    const entry = check({ ...words, emotion: "Low" }, { pattern: "unheard" });
    const missed = check({ ...words, note: "Old words" }, {
      reply: {
        feeling: "Low", under: "a", fact: "b", story: "c", now: "breath", way: "let_go", words: "d", pattern: "unfair", missed: true,
      },
    });
    const cards = [
      { local_date: "2026-12-20", practice: "walk", practice_done: true },
      { local_date: DAY, practice: "breaths", practice_done: null },
      { local_date: "2026-12-22", practice: "door", practice_done: null },
    ] as Material["cards"];
    const made = toughAsk(entry, all({ checks: [missed, entry], sprint, cards }), DAY)!;
    expect(made.read).toEqual([entry.id]);
    expect(made.ask).toMatchObject({
      kind: "tough",
      text: "He cut me off",
      feeling: "Low",
      pattern: "unheard",
      known: {
        plan: ["If I'm cut off, I finish."],
        missed: [{ pattern: "unfair", way: "let_go" }],
        practice: { key: "breaths", done: null },
      },
    });
    const sent = JSON.stringify(made.ask);
    expect(sent).not.toMatch(/2026|Old words/);
    expect(sent).not.toContain(entry.id);
    expect(readAsk(JSON.parse(sent))).not.toBeNull();
  });
  it("never says that he named a feeling which the app only guessed", () =>
    expect(toughAsk(check({ ...words, emotion: "Frustrated" }, { pattern: "unheard" }), all(), DAY)!.ask.feeling).toBeNull());
  it("takes a feeling in his own words along", () =>
    expect(goodAsk(check({ ...words, side: "good", emotion: "Left alone" }), all(), DAY)!.ask).toMatchObject({ kind: "good", feeling: "Left alone" }));
  it("is not made for one that may not be sent", () => {
    expect(toughAsk(check(words, { kept: true }), all(), DAY)).toBeNull();
    expect(goodAsk(check(words), all({ reads: false }), DAY)).toBeNull();
  });
});

describe("the evening and the week", () => {
  const at = (day: string, time: string, note: string, more: Parameters<typeof check>[0] = {}, about: Parameters<typeof check>[1] = {}) =>
    check({ note, local_date: day, created_at: new Date(`${day}T${time}:00+05:30`).toISOString(), is_private: false, ...more }, about);
  const morning = at(DAY, "09:00", "First");
  const night = at(DAY, "23:30", "Second");
  const late = at(DAY, "23:59", "After midnight", { created_at: "2026-12-21T19:00:00.000Z" });
  const before = at("2026-12-20", "14:00", "Third", { side: "good" });
  const kept = at(DAY, "13:00", "Kept", {}, { kept: true });
  const old = at("2026-12-12", "14:00", "Nine days old");

  it("are the newest first, with when they were in words", () => {
    const made = eveningAsk(all({ checks: [before, morning, night, late] }), DAY)!;
    expect((made.ask as { lines: unknown[] }).lines).toEqual([
      { when: "today, night", side: "tough", feeling: null, text: "After midnight" },
      { when: "today, night", side: "tough", feeling: null, text: "Second" },
      { when: "today, morning", side: "tough", feeling: null, text: "First" },
      { when: "yesterday, afternoon", side: "good", feeling: null, text: "Third" },
    ]);
    expect(made.read).toEqual([late.id, night.id, morning.id, before.id]);
    expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).not.toBeNull();
  });
  it("bring a feeling he named himself, unless it is danger", () => {
    const own = at(DAY, "10:00", "He cut me off", { emotion: "Left out" });
    const made = [eveningAsk(all({ checks: [own] }), DAY)!, weekAsk(all({ checks: [own] }), DAY)!, toughAsk(own, all({ checks: [own] }), DAY)!];
    for (const { ask } of made) {
      expect(JSON.stringify(ask)).toContain("Left out");
      expect(readAsk(JSON.parse(JSON.stringify(ask)))).toEqual(ask);
    }
    const danger = at(DAY, "10:00", "He cut me off", { emotion: "I want to end my life" });
    expect(JSON.stringify(eveningAsk(all({ checks: [danger] }), DAY)!.ask)).not.toContain("end my life");
  });
  it("reach back 14 and 30 days", () => {
    const checks = [at("2026-11-21", "10:00", "Thirty-one"), at("2026-11-22", "10:00", "Thirty"), at("2026-12-07", "10:00", "Fifteen"), at("2026-12-08", "10:00", "Fourteen")];
    const long = { checks };
    expect(eveningAsk(all(long), DAY)!.read).toEqual([checks[3].id]);
    expect(weekAsk(all(long), DAY)!.read).toEqual([checks[3].id, checks[2].id, checks[1].id]);
  });
  it("read the same entries that the answer is kept with", () => {
    const now = all({ checks: [before, kept, morning, night, old] });
    expect(eveningRead(now, DAY)).toEqual(eveningAsk(now, DAY)!.read);
    expect(eveningRead(now, "2026-12-20")).toEqual([before.id, old.id]);
    expect(eveningRead(all({ checks: [morning], reads: false }), DAY)).toEqual([]);
  });
  it("bring what his last week showed, unless something it came from may not go", () => {
    const week = (day: string, noticed: string | null, read: string[]) =>
      ({ id: `w-${day}`, local_date: day, beliefs: null, interview: null, week: { noticed, read } }) as unknown as Material["profiles"][number];
    const noticed = (fields: Partial<Material>) => eveningAsk(all({ checks: [old, before, morning], ...fields }), DAY)!.ask.known.noticed;
    const last = week("2026-12-20", "It is the long meetings.", [before.id, old.id]);
    expect(noticed({})).toBeNull();
    expect(noticed({ profiles: [week("2026-12-13", "Older", [old.id]), last, week("2026-12-21", null, [])] })).toBe("It is the long meetings.");
    // One is gone, or he keeps it here.
    expect(noticed({ profiles: [last], checks: [before, morning] })).toBeNull();
    expect(noticed({ profiles: [last], checks: [{ ...old, review: { ...old.review!, kept: true } }, before, morning] })).toBeNull();
    // Then the one before it still counts, if everything behind that one is there.
    expect(noticed({ profiles: [week("2026-12-13", "Older", [old.id]), week("2026-12-20", "Gone", ["id-gone"])] })).toBe("Older");
    // It can speak of a belief, and a belief goes along only after "That's me".
    const about = (...mine: (boolean | undefined)[]) =>
      noticed({ profiles: [{ ...last, beliefs: mine.map((m) => ({ pattern: "unheard", thought: "They think less of me.", mine: m })) } as unknown as typeof last] });
    expect(about()).toBe("It is the long meetings.");
    expect(about(true, true)).toBe("It is the long meetings.");
    expect(about(true, false)).toBeNull();
    expect(about(undefined)).toBeNull();
    // From long ago it says little about now.
    expect(noticed({ profiles: [week("2026-11-08", "Long ago", [old.id])] })).toBeNull();
    expect(noticed({ profiles: [week("2026-12-20", "I want to end my life", [old.id])] })).toBeNull();
  });
  it("are the only ones that bring it: a reply to one entry looks once more at that entry alone", () => {
    const week = { id: "w", local_date: "2026-12-20", beliefs: null, interview: null, week: { noticed: "It is the long meetings.", read: [before.id] } };
    const now = all({ checks: [before, morning], profiles: [week as unknown as Material["profiles"][number]] });
    expect(eveningAsk(now, DAY)!.ask.known.noticed).toBe("It is the long meetings.");
    expect(toughAsk(morning, now, DAY)!.ask.known.noticed).toBeNull();
    expect(weekAsk(now, DAY)?.ask.known.noticed ?? null).toBeNull();
  });
  it("take what he wrote after midnight as part of the evening before", () => {
    const late = at("2026-12-22", "00:40", "Can't sleep");
    const early = at("2026-12-22", "06:10", "Up early");
    const made = eveningAsk(all({ checks: [morning, late, early] }), DAY)!;
    expect(made.ask.lines.map((l) => [l.when, l.text])).toEqual([["today, night", "Can't sleep"], ["today, morning", morning.note]]);
    expect(made.ask.known.digest.lately.tough).toBe(2);
    expect(eveningRead(all({ checks: [morning, late, early] }), DAY)).toEqual(made.read);
    // The next evening it is a day old, not today's.
    expect(eveningAsk(all({ checks: [late, early] }), "2026-12-22")!.ask.lines.map((l) => l.when)).toEqual(["today, morning", "yesterday, night"]);
  });
  describe("with a page from his journal", () => {
    /** Pasted at 9 in the evening of `pasted`. */
    const page = (day: string, pasted = DAY, more: Parameters<typeof check>[0] = {}, about = {}) =>
      at(pasted, "21:00", `Page of ${day}`, { local_date: day, source: "journal", ...more }, about);
    const texts = (made: { ask: { lines?: { text: string }[] } } | null) => made?.ask.lines?.map((l) => l.text);

    it("say how long ago its day was, and no part of the day", () => {
      const checks = [morning, page(DAY), page("2026-12-20"), page("2026-12-18"), before];
      const made = eveningAsk(all({ checks }), DAY)!;
      expect(made.ask.lines.map((l) => [l.when, l.text])).toEqual([
        ["today, journal", "Page of 2026-12-21"],
        ["today, morning", "First"],
        ["yesterday, journal", "Page of 2026-12-20"],
        ["yesterday, afternoon", "Third"],
        ["3 days ago, journal", "Page of 2026-12-18"],
      ]);
      expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).toEqual(made.ask);
    });
    it("leave its day alone when he pastes it at night", () => {
      const late = page("2026-12-20", DAY, { created_at: "2026-12-21T20:00:00.000Z" }); // 1:30 am on the 22nd
      expect(eveningAsk(all({ checks: [late] }), DAY)!.ask.lines[0].when).toBe("yesterday, journal");
    });
    it("bring it for two weeks from the day he pasted it, however old its day is", () => {
      const old = page("2025-03-02");
      const on = (date: string) => texts(eveningAsk(all({ checks: [old] }), date));
      expect(on(DAY)).toEqual([old.note]);
      expect(on("2027-01-03")).toEqual([old.note]);
      expect(on("2027-01-04")).toBeUndefined();
      const [line] = eveningAsk(all({ checks: [old] }), DAY)!.ask.lines;
      expect(line.when).toBe("659 days ago, journal");
      expect(eveningAsk(all({ checks: [page("1995-01-01")] }), DAY)!.ask.lines[0].when).toBe("9999 days ago, journal");
      for (const made of [speedAsk(all({ checks: [old] }), DAY), profileAsk(all({ checks: [old] }), DAY)]) {
        expect(texts(made)).toEqual([old.note]);
        expect(readAsk(JSON.parse(JSON.stringify(made!.ask)))).toEqual(made!.ask);
      }
    });
    it("make this morning's card anew for yesterday's page, not for an older one", () => {
      const pasted = (day: string) => page(day, "2026-12-22", { created_at: "2026-12-22T03:00:00.000Z" });
      expect(eveningRead(all({ checks: [morning] }), DAY)).toEqual([morning.id]);
      const [last, older] = [pasted(DAY), pasted("2026-12-19")];
      expect(eveningRead(all({ checks: [morning, last, older] }), DAY)).toEqual([last.id, morning.id]);
      expect(eveningRead(all({ checks: [morning, last, older] }), "2026-12-22")).toEqual([last.id, morning.id, older.id]);
    });
    it("mark an older one until an evening has read it", () => {
      const checks = [page(DAY), page("2026-12-19"), page("2026-11-02")];
      const fresh = (cards: object[], date = DAY) => eveningAsk(all({ checks, cards: cards as Material["cards"] }), date)!.ask.lines.map((l) => l.fresh);
      expect(fresh([])).toEqual([undefined, true, true]);
      const card = (day: string, ...read: string[]) => ({ local_date: day, practice: null, practice_done: null, coach: { read } });
      expect(fresh([card(DAY, checks[1].id)])).toEqual([undefined, undefined, true]);
      // The card for tomorrow is the one being made: a second look must see the same.
      expect(fresh([card("2026-12-22", ...checks.map((c) => c.id))])).toEqual([undefined, true, true]);
      expect(fresh([card("2026-12-22", ...checks.map((c) => c.id))], "2026-12-22")).toEqual([undefined, undefined, undefined]);
    });
    it("find room for the last two days first, then for what is new, then for the rest", () => {
      const long = (c: ReturnType<typeof check>) => ({ ...c, note: `${c.note} ${"word ".repeat(2_990)}`.trim() });
      const rest = Array.from({ length: 8 }, (_, i) => long(at(`2026-12-${19 - i}`, "10:00", `Rest ${i}`)));
      const [now, old] = [long(morning), long(page("2026-11-02"))];
      const { read } = eveningAsk(all({ checks: [...rest, old, now] }), DAY)!;
      expect(read).toEqual([now.id, ...rest.slice(0, 6).map((c) => c.id), old.id]);
    });
    it("look back on a week by its day, also when he pasted it on Monday", () => {
      const checks = [page("2026-12-19", DAY), page("2026-11-02", "2026-12-19"), before];
      const made = weekAsk(all({ checks }), "2026-12-20")!;
      expect(made.ask.lines.map((l) => l.when)).toEqual(["today, afternoon", "yesterday, journal"]);
    });
    it("never bring one that stays here", () => {
      expect(eveningAsk(all({ checks: [page(DAY, DAY, {}, { kept: true }), page("2026-11-02", DAY, { is_private: true })] }), DAY)).toBeNull();
    });
    it("look for danger without all that he told, because nothing else of the answer is shown", () => {
      const own = page("2026-11-02", DAY, { side: "good" });
      const about = "I teach maths.";
      const talk = [{ id: "t", kind: "first", n: 1, question: "Who matters most?", answer: "My sister" }] as unknown as Material["talk"];
      const made = dangerAsk(own, all({ checks: [own, morning], about, talk }), DAY)!;
      expect(made.ask).toMatchObject({ kind: "good", when: "49 days ago, journal", text: own.note });
      expect(JSON.stringify(made.ask)).not.toMatch(/maths|sister/);
      expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).toEqual(made.ask);
      expect(dangerAsk(own, all({ reads: false }), DAY)).toBeNull();
      expect(dangerAsk({ ...own, is_private: true }, all(), DAY)).toBeNull();
    });
    it("say so in the reply to it, and only there", () => {
      const own = page("2026-12-20");
      const made = toughAsk(own, all({ checks: [own, morning] }), DAY)!;
      expect(made.ask.when).toBe("yesterday, journal");
      expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).toEqual(made.ask);
      expect(toughAsk(morning, all({ checks: [own, morning] }), DAY)!.ask).not.toHaveProperty("when");
    });
  });
  it("carry how it went, but only with an entry that goes", () => {
    const situations = [
      situation({ mood_check_id: morning.id, outcome: "We talked", words: "Can I finish?", status: "closed", feared: "He'll laugh" }),
      situation({ mood_check_id: kept.id, outcome: "Secret outcome", feared: "Secret fear", status: "closed" }),
      situation({ mood_check_id: null, outcome: "Nobody's", status: "closed" }),
    ];
    const sent = JSON.stringify(eveningAsk(all({ checks: [morning, kept], situations }), DAY)!.ask);
    expect(sent).toContain("We talked");
    expect(sent).toContain('"feared":"He\'ll laugh"');
    expect(sent).not.toMatch(/Can I finish|Secret|Nobody|Kept|2026|id-/);
  });
  it("leave out a fear that is still open and sounds unsafe, and count its length", () => {
    const line = (feared: string) =>
      eveningAsk(all({ checks: [morning], situations: [situation({ mood_check_id: morning.id, feared })] }), DAY)?.ask.lines[0];
    expect(line("He'll laugh")).toMatchObject({ feared: "He'll laugh" });
    expect(line("I want to end my life")).not.toHaveProperty("feared");
    expect(line("x".repeat(120_000))).toBeUndefined();
  });
  it("never put a fear next to how another one went", () => {
    const [one, two] = [{ feared: "He'll laugh" }, { outcome: "We talked", status: "closed" as const }];
    const situations = [one, two].map((s) => situation({ mood_check_id: morning.id, ...s }));
    const [line] = eveningAsk(all({ checks: [morning], situations }), DAY)!.ask.lines;
    expect(line).toMatchObject({ went: "We talked" });
    expect(line).not.toHaveProperty("feared");
  });
  it("are not made when nothing may go", () => {
    expect(eveningAsk(all({ checks: [kept] }), DAY)).toBeNull();
    expect(eveningAsk(all({ checks: [morning], reads: false }), DAY)).toBeNull();
    expect(speedAsk(all({ checks: [morning], reads: false }), DAY)).toBeNull();
    expect(weekAsk(all(), DAY)).toBeNull();
  });
  it("stop at 120,000 characters, with whole entries only", () => {
    const checks = Array.from({ length: 10 }, (_, i) => at(DAY, `10:${10 + i}`, `${i} ${"word ".repeat(2_990)}`.trim()));
    const made = weekAsk(all({ checks }), DAY)!;
    const { lines } = made.ask as { lines: { text: string }[] };
    expect(lines.length).toBe(8);
    expect(lines.reduce((n, l) => n + l.text.length, 0)).toBeLessThanOrEqual(120_000);
    expect(lines[0].text).toBe(checks[9].note);
    expect(lines.every((l) => checks.some((c) => c.note === l.text))).toBe(true);
  });
  it("leave out one that does not fit, and still take the shorter ones before it", () => {
    const long = (time: string) => at(DAY, time, "word ".repeat(2_990).trim());
    const checks = [at(DAY, "08:00", "Slept badly"), ...["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map(long)];
    const { read } = eveningAsk(all({ checks }), DAY)!;
    expect(read).toHaveLength(9);
    expect(read.at(-1)).toBe(checks[0].id);
    expect(read).not.toContain(checks[1].id);
  });
  it("count what he did to feel better, but not what belongs to an entry that stays here", () => {
    const rows = [
      did({ mood_check_id: morning.id }),
      did({ lighter: false }),
      did({ activity: "talk", mood_check_id: kept.id }),
      did({ activity: "loosen", local_date: "2026-12-25" }),
    ];
    const { known } = eveningAsk(all({ checks: [morning, kept], activities: rows }), DAY)!.ask;
    expect(known.lifted).toEqual([{ activity: "walk", helped: 1, tried: 2 }]);
  });
  it("count nothing that he keeps here", () => {
    // Nor what he wrote before a meeting: it is nothing hard that he carries.
    const meeting = situation({ mood_check_id: null, feared: "I'll freeze" });
    const situations = [situation({ mood_check_id: kept.id }), situation({ mood_check_id: morning.id }), meeting];
    const { known } = eveningAsk(all({ checks: [morning, kept], situations }), DAY)!.ask as unknown as { known: { digest: object } };
    expect(known.digest).toMatchObject({ tough: 1, open: 1 });
  });
});

describe("the week, for what drives him", () => {
  const SUNDAY = "2026-12-20";
  const hard = (day: string, note: string, about = {}) =>
    check({ note, local_date: day, created_at: `${day}T08:00:00.000Z`, is_private: false }, { pattern: "unheard", ...about });
  const three = [hard("2026-12-10", "One"), hard("2026-12-14", "Two"), hard("2026-12-18", "Three")];
  type Profile = Material["profiles"][number];
  const row = (day: string, fields: Partial<Profile>) => ({ id: `p-${day}`, local_date: day, beliefs: null, interview: null, week: null, ...fields }) as Profile;
  const drive = (thought: string, mine?: boolean, pattern = "unheard") => ({ pattern, trigger: null, thought, does: null, truer: "Truer", origin: null, mine }) as NonNullable<Profile["beliefs"]>[number];
  const told = (answer: string, fields = {}) => [{ question: "When did you first feel this?", answer, at: "2026-12-14T08:00:00.000Z", ...fields }];

  it("says what each entry is about, and explains what has three of them", () => {
    const made = weekAsk(all({ checks: [...three, hard("2026-12-19", "Tense", { pattern: "tension" })] }), SUNDAY)!;
    expect(made.ask.explain).toEqual(["unheard"]);
    expect(made.ask.lines.map((l) => l.about)).toEqual(["tension", "unheard", "unheard", "unheard"]);
    expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).toEqual(made.ask);
  });
  it("explains nothing when one of the three stays here, or he has confirmed it", () => {
    const kept = [...three.slice(1), hard("2026-12-10", "One", { kept: true })];
    expect(weekAsk(all({ checks: kept }), SUNDAY)!.ask.explain).toEqual([]);
    const profiles = [row("2026-12-13", { beliefs: [drive("Mine", true)] })];
    expect(weekAsk(all({ checks: three, profiles }), SUNDAY)!.ask.explain).toEqual([]);
  });
  it("takes his answers along, unless they stay here", () => {
    const profiles = [
      row("2026-12-06", { interview: told("Kept", { kept: true }) }),
      row("2026-12-07", { interview: told("I want to end my life") }),
      row("2026-12-08", { interview: told(" ") }),
      row("2026-12-13", { interview: told("In my first job") }),
    ];
    const made = weekAsk(all({ checks: three, profiles }), SUNDAY)!;
    expect(made.ask.told).toEqual([{ question: "When did you first feel this?", answer: "In my first job" }]);
    expect(made.read).toEqual([three[2].id, three[1].id, three[0].id, "p-2026-12-13"]);
  });
  it("counts only while every entry and answer is still there", () => {
    const profiles = [row("2026-12-13", { interview: told("In my first job") })];
    const now = all({ checks: three, profiles });
    const { read } = weekAsk(now, SUNDAY)!;
    expect(stillThere(read, now, now)).toBe(true);
    // Changed meanwhile, so the answer is about words he no longer has.
    expect(stillThere(read, { ...now, checks: [{ ...three[0], note: "Something else" }, ...three.slice(1)] }, now)).toBe(false);
    expect(stillThere(read, { ...now, checks: three.slice(1) }, now)).toBe(false);
    expect(stillThere(read, { ...now, profiles: [] }, now)).toBe(false);
    expect(stillThere(read, { ...now, profiles: [row("2026-12-13", { interview: told("In my first job", { kept: true }) })] }, now)).toBe(false);
  });
  it("says what is not him, and every request says what is", () => {
    const profiles = [
      row("2026-12-06", { beliefs: [drive("No", false), drive("Only a guess", undefined, "tension")] }),
      row("2026-12-13", { beliefs: [drive("Mine", true, "unfair")] }),
    ];
    const now = all({ checks: three, profiles });
    const mine = [{ pattern: "unfair", thought: "Mine" }];
    const asks = [weekAsk(now, SUNDAY)!.ask, eveningAsk(now, SUNDAY)!.ask, toughAsk(three[2], now, SUNDAY)!.ask, goodAsk({ ...three[2], side: "good" }, now, SUNDAY)!.ask];
    for (const ask of asks) {
      expect(ask.known.mine).toEqual(mine);
      expect(JSON.stringify(ask)).not.toContain("Only a guess");
    }
    expect(weekAsk(now, SUNDAY)!.ask.refused).toEqual([{ pattern: "unheard", thought: "No" }]);
  });
});

describe("what he told about himself, and what the app counts of his life", () => {
  const at = (day: string, note: string) => check({ note, local_date: day, created_at: `${day}T08:00:00.000Z`, is_private: false });
  const entry = at(DAY, "He cut me off");
  const scored = (day: string, scores: object) => ({ id: `p-${day}`, local_date: day, beliefs: null, interview: null, week: null, pillar_scores: scores, created_at: `${day}T08:00:00.000Z` }) as unknown as Material["profiles"][number];
  const now = (fields: Partial<Material> = {}) => all({ checks: [entry], ...fields });
  const known = (fields: Partial<Material> = {}) => toughAsk(entry, now(fields), DAY)!.ask.known;

  it("goes along with every request", () => {
    const about = "I shared too much at my last job. I left in December.";
    const material = now({ about });
    for (const made of [toughAsk(entry, material, DAY), eveningAsk(material, DAY), weekAsk(material, DAY), speedAsk(material, DAY)]) {
      expect(made!.ask.known.about).toBe(about);
      expect(readAsk(JSON.parse(JSON.stringify(made!.ask)))).toEqual(made!.ask);
    }
    expect(known()).not.toHaveProperty("about");
    expect(known({ about: "  " })).not.toHaveProperty("about");
    expect(known({ about: "I want to end my life" })).not.toHaveProperty("about");
  });
  it("his four scores, with the ones before and the days he counted", () => {
    const profiles = [
      scored("2026-12-06", { health: 5, relationships: 6, career: 5, money: 6 }),
      scored("2026-12-13", { health: 4, relationships: 6, career: 5, money: 6 }),
      scored("2026-12-20", { health: 3, relationships: 6, career: 5, money: 6, days: { health: 2, money: null } }),
    ];
    expect(known({ profiles }).areas).toEqual({
      scores: { health: 3, relationships: 6, career: 5, money: 6 },
      before: { health: 4, relationships: 6, career: 5, money: 6 },
      days: { health: 2 },
    });
    expect(known({ profiles: profiles.slice(0, 1) }).areas).toMatchObject({ before: null, days: {} });
    expect(known()).not.toHaveProperty("areas");
  });
  it("what he feared before a meeting, and how it went", () => {
    const meeting = (day: string, fields: Partial<ReturnType<typeof situation>>) =>
      situation({ mood_check_id: null, local_date: day, created_at: `${day}T04:00:00.000Z`, ...fields });
    const situations = [
      meeting("2026-10-01", { feared: "Long ago" }),
      meeting("2026-12-19", { feared: "They will say no", came_true: "no", outcome: "They asked for more", status: "closed" }),
      meeting(DAY, { feared: "I'll freeze" }),
      meeting(DAY, { feared: "Secret", is_private: true }),
      meeting(DAY, { feared: "I want to end my life" }),
      meeting(DAY, { feared: "x".repeat(31_000) }),
    ];
    expect(known({ situations }).feared).toEqual([
      { when: "today, morning", feared: "I'll freeze", came: null, went: null },
      { when: "2 days ago, morning", feared: "They will say no", came: "no", went: "They asked for more" },
    ]);
    expect(known()).not.toHaveProperty("feared");
  });
  it("is enough to bring an AI up to speed, also without an entry", () => {
    const made = speedAsk(all({ about: "I am new here." }), DAY)!;
    expect(made.ask).toMatchObject({ kind: "speed", lines: [], known: { about: "I am new here." } });
    expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).toEqual(made.ask);
    expect(speedAsk(now(), DAY)!.ask.lines).toHaveLength(1);
    expect(speedAsk(all(), DAY)).toBeNull();
  });
});
