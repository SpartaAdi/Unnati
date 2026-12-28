import { describe, expect, it } from "vitest";
import { asData, asText, type Saved } from "@/lib/export";
import type { RecordOf } from "@/lib/records";
import { check, did, fact, good, situation, talk, win } from "./coach/make";

const ZONE = "Asia/Kolkata";
const NOW = new Date("2026-12-23T11:00:00+05:30");
const on = (day: string, time = "12:00") => ({ local_date: day, created_at: new Date(`${day}T${time}:00+05:30`).toISOString() });
const none: Saved = {
  app_settings: [], profiles: [], sprints: [], mood_checks: [], situations: [], good_things: [], evenings: [], daily_cards: [], wins: [], activities: [], ai_use: [], talk: [], facts: [], traits: [], proofs: [],
};
const row = <T,>(more: object) => ({ id: crypto.randomUUID(), updated_at: "", deleted_at: null, ...more }) as T;

describe("everything as text", () => {
  it("starts with what he told about himself", () => {
    const settings = row<RecordOf<"app_settings">>({ ...on("2026-12-21"), memory: "I teach maths.\nMy sister lives next door." });
    const text = asText({ ...none, app_settings: [settings] }, ZONE, NOW);
    expect(text).toContain("## About me\n\nI teach maths.\nMy sister lives next door.\n");
    expect(text).not.toContain("Nothing written yet");
    expect(asText({ ...none, app_settings: [{ ...settings, memory: null }] }, ZONE, NOW)).toContain("Nothing written yet");
  });
  it("holds his profile by part, and what he told, without what he said is not him", () => {
    const text = asText(
      {
        ...none,
        facts: [
          fact({ part: "people", line: "Your sister calls late.", mine: true }),
          fact({ part: "now", line: "You teach maths." }),
          fact({ part: "now", line: "You live alone.", mine: true, until: "2026-12-22" }),
          fact({ part: "now", line: "You hate noise.", mine: false }),
          fact({
            part: "drives",
            line: "If I sleep, I let her down.",
            more: { trigger: "A late call", does: "I stay awake", truer: "It can wait." },
            mine: true,
          }),
        ],
        talk: [
          talk({ question: "Who matters most?", answer: "My sister.\nAnd my choir.", ...on("2026-12-21") }),
          talk({ question: "What else?", answer: null, skipped: true, ...on("2026-12-21") }),
        ],
      },
      ZONE,
      NOW,
    );
    expect(text).toContain(
      [
        "## My profile",
        "### What drives me\n\n- If I sleep, I let her down. Truer: It can wait.",
        "### My people\n\n- Your sister calls late.",
        "### My life now\n\n- You teach maths. (new)\n- You live alone. (until Tuesday 22 December 2026)",
      ].join("\n\n"),
    );
    expect(text).toContain("- Who matters most? My sister.\n  And my choir.");
    expect(text).not.toMatch(/hate noise|What else/);
  });
  it("leaves out days on which only Claude was asked", () => {
    const use = row<RecordOf<"ai_use">>({ ...on("2026-12-22"), ai: "claude", micros: 5 });
    expect(asText({ ...none, ai_use: [use] }, ZONE, NOW)).toContain("Nothing written yet");
  });

  it("reads like a diary, the newest day first", () => {
    const text = asText(
      {
        ...none,
        mood_checks: [
          check({ id: "a", ...on("2026-12-21", "15:20"), emotion: "Frustrated", note: "They cut me off.\nTwice." }, { pattern: "unheard", place: "work", back: { question: "What did you want to say?", answer: "One point.\nNot more." } }),
          check({ id: "b", ...on("2026-12-22", "09:05"), side: "good", emotion: "Calm", note: "A long walk" }),
        ],
        situations: [
          situation({ ...on("2026-12-21", "15:22"), mood_check_id: "a", choice: "say", words: "Let me finish.", status: "closed", closed_at: on("2026-12-21", "18:00").created_at, outcome: "They listened", feared: "They'll laugh", came_true: "partly" }),
          situation({ ...on("2026-12-22", "10:00"), mood_check_id: null, feared: "I'll freeze.\nIn front of all.", came_true: "no", outcome: "I spoke first", status: "closed" }),
          situation({ ...on("2026-12-22", "11:00"), mood_check_id: null, feared: "Too long", status: "open" }),
        ],
        good_things: [good({ ...on("2026-12-21", "21:00"), note: "Tea at home" })],
        wins: [win({ ...on("2026-12-22"), note: "I finished my point" })],
        activities: [did({ ...on("2026-12-22"), activity: "breathe" }), did({ ...on("2026-12-22"), activity: "talk", lighter: false })],
        evenings: [row<RecordOf<"evenings">>({ ...on("2026-12-21", "21:00"), note: "Long day" })],
        daily_cards: [row<RecordOf<"daily_cards">>({ ...on("2026-12-22"), focus: "One calm line", task_done: "small", practice: "walk", practice_done: true })],
      },
      ZONE,
      NOW,
    );
    expect(text).toBe(`# Unnati

Copied on Wednesday 23 December 2026

## Tuesday 22 December 2026

One thing: One calm line Done, the small version.
Practice: Walk for five minutes between meetings. Done.

- 9:05 am, good, Calm: A long walk
- Before a meeting, I feared: I'll freeze.
  In front of all.
  - It went as feared: No
  - How it went: I spoke first
- Before a meeting, I feared: Too long
- Win: I finished my point
- Did: Breathe slowly. Lighter after it.
- Did: Talk to someone I trust. The same after it.

## Monday 21 December 2026

- 3:20 pm, tough, Frustrated, Not heard, at work: They cut me off.
  Twice.
  - What did you want to say? One point.
    Not more.
  - Say it: Let me finish.
  - I feared: They'll laugh
  - It went as feared: Partly
  - How it went: They listened
- Good thing: Tea at home
- The day: Long day
`);
  });

  it("puts how he sees himself, his levels and his plans first", () => {
    const text = asText(
      {
        ...none,
        app_settings: [row<RecordOf<"app_settings">>({ ...on("2026-12-14"), abilities: { calm: { level: 3, since: "2026-12-14" }, speak_up: { level: 2, since: "2026-12-14" } } })],
        traits: [row<RecordOf<"traits">>({ ...on("2026-12-14"), answers: Array(20).fill(3) })],
        sprints: [
          row<RecordOf<"sprints">>({
            ...on("2026-12-14"), pillar: "career", result: "Calm in every meeting", starts_on: "2026-12-14", ends_on: "2027-01-12", status: "active",
            feeling_shifts: [{ from: "speak_up", to: "Steady", how: "I pause, then finish.", activity: "prepare", todo: "Write your point in one line." }], belief_shifts: [{ from: "Nobody listens", to: "One line is enough" }],
          }),
        ],
        profiles: [row<RecordOf<"profiles">>({ ...on("2026-12-20"), pillar_scores: { health: 5, relationships: 6, career: 3, money: 7, days: { career: 4, health: null } } })],
      },
      ZONE,
      NOW,
    );
    const parts = ["## How I see myself, 1 to 5\n\n- Outgoing: 3", "## My levels\n\n- Speaking up: level 2. I say it days later.\n- Staying calm: level 3. I pause before I answer.", "## My 30 days"];
    const places = parts.map((part) => text.indexOf(part));
    expect(places.every((at, i) => at > (places[i - 1] ?? 0)), text).toBe(true);
    expect(text).toContain("Career, from Monday 14 December 2026: Calm in every meeting\n- Speaking up: I pause, then finish.\n  - Nobody listens. Truer: One line is enough\n  - To feel better: Prepare the talk. Write your point in one line.");
    expect(text).toContain("- The four areas: Health 5, Relationships 6, Career 3, Money 7. Days I spoke up: 4 of 7\n");
  });

  it("marks a private entry, and says so when there is nothing yet", () => {
    expect(asText({ ...none, mood_checks: [check({ ...on("2026-12-21"), is_private: true, emotion: null, note: "Dark words" })] }, ZONE, NOW)).toContain(
      "- 12:00 pm, private: Dark words",
    );
    expect(asText(none, ZONE, NOW)).toBe("# Unnati\n\nCopied on Wednesday 23 December 2026\n\nNothing written yet.\n");
  });

  it("files an entry under the day it was saved for, also after midnight", () => {
    const text = asText({ ...none, evenings: [row<RecordOf<"evenings">>({ local_date: "2026-12-21", created_at: "2026-12-21T19:30:00Z", note: "Late" })] }, ZONE, NOW);
    expect(text).toContain("## Monday 21 December 2026\n\n- The day: Late");
  });
});

it("gives every record as data", () => {
  const entry = check({ ...on("2026-12-21"), is_private: true });
  const data = JSON.parse(asData({ ...none, mood_checks: [entry] }, NOW));
  expect(data).toMatchObject({ app: "Unnati", copied_at: "2026-12-23T05:30:00.000Z" });
  expect(Object.keys(data.records).sort()).toEqual(Object.keys(none).sort());
  expect(data.records.mood_checks).toEqual([JSON.parse(JSON.stringify(entry))]);
});
