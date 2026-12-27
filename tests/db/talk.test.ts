import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { ANNA, openTestDb, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const add = (table: "talk" | "facts", row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: "2026-12-28", ...row };
  const names = Object.keys(all);
  return db
    .as(ANNA)
    .query(`insert into public.${table} (${names}) values (${names.map((_, i) => `$${i + 1}`)}) returning *`, Object.values(all));
};

it("a question is asked, answered or left out", async () => {
  const [asked] = await add("talk", { kind: "first", n: 1, question: "What does a normal day look like?" });
  expect(asked).toMatchObject({ answer: null, skipped: null, past: null, seen: null });
  const [skipped] = await add("talk", { kind: "first", n: 2, question: "And a good one?", skipped: true });
  expect(skipped).toMatchObject({ answer: null, skipped: true });
});

it("knows three talks and eight parts of the profile, and no others", async () => {
  for (const kind of ["first", "more", "sunday"]) await add("talk", { kind });
  await expect(add("talk", { kind: "chat" })).rejects.toThrow(/check constraint/);
  for (const part of ["short", "drives", "people", "now", "strengths", "going", "helps", "talk"]) await add("facts", { part });
  await expect(add("facts", { part: "diagnosis" })).rejects.toThrow(/check constraint/);
});

it("takes an answer of 15,000 characters and a line of 300", async () => {
  await add("talk", { kind: "more", answer: "अ".repeat(15_000) });
  await expect(add("talk", { kind: "more", answer: "a".repeat(15_001) })).rejects.toThrow(/check constraint/);
  await add("facts", { part: "now", line: "a".repeat(300) });
  await expect(add("facts", { part: "now", line: "a".repeat(301) })).rejects.toThrow(/check constraint/);
});

it("keeps where a line comes from, what he said about it, and until when it was true", async () => {
  const sources = [{ table: "talk", id: "x", from: 0, to: 4, check: "1a" }];
  const [line] = await add("facts", {
    part: "drives",
    line: "If I ask, I look weak.",
    more: JSON.stringify({ trigger: "A review", does: "I stay quiet.", truer: "Asking is part of the work." }),
    sources: JSON.stringify(sources),
    mine: true,
    until: "2026-12-30",
  });
  expect(line).toMatchObject({ sources, mine: true, until: "2026-12-30" });
});
