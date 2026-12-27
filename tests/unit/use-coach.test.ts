import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type LocalStore, openStore } from "@/lib/store/local-store";
import { ANSWERS } from "./coach/ask-samples";

const ZONE = "Asia/Kolkata";
let store: LocalStore;
// The hook runs without a screen: everything it needs is the store.
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), useCallback: <T,>(f: T) => f }));
vi.mock("@/lib/data-provider", () => ({
  useRecords: (table: "mood_checks") => store.all(table),
  useStore: () => ({ all: store.all, put: store.put, remove: store.remove }),
  useSettings: () => ({ timeZone: ZONE }),
}));
// Another name, because this is no component.
const { useCoach: coach } = await import("@/features/write/use-coach");

const at = (day: string, time = "20:00") => new Date(`${day}T${time}:00+05:30`);
const TODAY = "2026-12-22";
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(TODAY));
  store = await openStore(crypto.randomUUID(), () => new Date());
});
afterEach(() => {
  store.close();
  vi.useRealTimers();
});
const paste = (day: string, note = "My boss talked over me all day") => coach().save(note, "tough", undefined, { source: "journal", local_date: day });
const now = (id: string) => store.all("mood_checks").find((c) => c.id === id)!;
const open = () => store.all("situations").filter((s) => s.status === "open");
const answer = ANSWERS.tough;

it("a page of yesterday takes its reply, an old one only the look for danger, also after an edit", async () => {
  const near = await paste("2026-12-21");
  expect(await coach().attach(near.id, { note: near.record.note!, answer })).toBe(true);
  expect(now(near.id).review?.reply).toEqual(answer);

  const old = await paste("2026-12-10");
  expect(old.what).toBe("filed");
  const edited = await coach().save("My boss talked over me all day, twice", "tough", old.record);
  expect(edited.what).toBe("kept");
  expect(await coach().attach(old.id, { note: edited.record.note!, answer })).toBe(false);
  expect(now(old.id).review?.reply).toBeUndefined();
  expect(now(old.id).emotion).toBe(edited.record.emotion);
  expect(await coach().attach(old.id, { note: edited.record.note!, answer: { danger: true } })).toBe(true);
  expect(now(old.id).is_private).toBe(true);
});

it("a page moved to an old day while its reply is on the way gets none", async () => {
  const { id, record } = await paste("2026-12-21");
  await coach().moveTo(id, "2026-12-10");
  expect(open()).toHaveLength(0);
  expect(await coach().attach(id, { note: record.note!, answer })).toBe(false);
});

it("a page deleted on the other device while he edits it here keeps its day", async () => {
  const { id, record } = await paste("2026-12-10");
  await store.remove("mood_checks", id);
  const again = await coach().save("My boss talked over me, and it rained", "tough", record);
  expect(again.record).toMatchObject({ local_date: "2026-12-10", source: "journal" });
  expect(open()).toHaveLength(0);
});

it("on a day with a private entry an old page is still filed, and one of today waits", async () => {
  await store.put("mood_checks", { note: "x", side: "tough", source: "check", is_private: true });
  expect((await paste("2026-12-10")).what).toBe("filed");
  expect((await paste(TODAY, "Another long day")).what).toBe("paused");
});

it("a page that has become old is not opened again by Good and Tough", async () => {
  const { record } = await paste("2026-12-21");
  expect(open()).toHaveLength(1);
  await coach().change(record, { side: "good" });
  vi.setSystemTime(at("2026-12-26"));
  await coach().change(record, { side: "tough" });
  expect(open()).toHaveLength(0);
});

it("what he has begun about a page stays when it moves", async () => {
  const { id } = await paste("2026-12-21");
  await store.put("situations", { id: open()[0].id, choice: "say", words: "Let me finish." });
  await coach().moveTo(id, "2026-12-10");
  expect(open()).toHaveLength(1);
});
