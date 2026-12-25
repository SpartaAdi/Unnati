import { expect, it } from "vitest";
import { askAbout, isMeeting, linkedTo, openSituations } from "@/lib/situations";
import { check, did, situation, win } from "./make";

const TODAY = "2026-12-21";

it("asks the right question at the right time", () => {
  const ask = (fields: Parameters<typeof situation>[0]) => askAbout(situation(fields), TODAY, new Date(`${TODAY}T12:00:00Z`));
  expect(ask({ choice: null })).toBe("finish");
  expect(ask({ choice: "say", due_on: TODAY })).toBe("said");
  expect(ask({ choice: "do", due_on: "2026-12-20" })).toBe("did");
  expect(ask({ choice: "say", due_on: "2026-12-22" })).toBeNull();
  expect(ask({ choice: "let_go", due_on: TODAY })).toBe("still");
  expect(ask({ choice: "say", due_on: TODAY, local_date: "2026-12-14" })).toBe("week");
  expect(ask({ choice: null, local_date: "2026-12-14" })).toBe("week");
  expect(ask({ choice: "say", due_on: "2027-01-13", local_date: "2026-12-14" })).toBeNull();
});

it("asks about a meeting, which has no entry, whether it is over", () => {
  const meeting = situation({ mood_check_id: null, feared: "I'll freeze", due_on: TODAY });
  expect(isMeeting(meeting)).toBe(true);
  expect(isMeeting(situation({ mood_check_id: "m", feared: "I'll freeze" }))).toBe(false);
  expect(isMeeting(situation({ mood_check_id: null, feared: null }))).toBe(false);
  expect(askAbout(meeting, TODAY, new Date(`${TODAY}T12:00:00Z`))).toBe("met");
  expect(askAbout({ ...meeting, due_on: "2026-12-22" }, TODAY, new Date(`${TODAY}T12:00:00Z`))).toBeNull();
});

it("does not ask about something he just wrote", () => {
  const s = situation({ choice: "say", due_on: TODAY, updated_at: `${TODAY}T11:30:00Z` });
  expect(askAbout(s, TODAY, new Date(`${TODAY}T12:00:00Z`))).toBeNull();
  expect(askAbout(s, TODAY, new Date(`${TODAY}T12:31:00Z`))).toBe("said");
});

it("lists open ones, oldest first, and never a private one", () => {
  const a = situation({ local_date: "2026-12-20" });
  const b = situation({ created_at: "2026-12-21T09:00:00Z" });
  expect(openSituations([b, situation({ status: "closed" }), situation({ is_private: true }), a])).toEqual([a, b]);
});

it("knows what goes with an entry when it is deleted", () => {
  const m = check({ id: "m" });
  const s = situation({ id: "s", mood_check_id: "m" });
  const w = win({ id: "w", situation_id: "s" });
  const own = win({ id: "x", situation_id: "m" });
  const walk = did({ id: "d", mood_check_id: "m" });
  const all = { situations: [s, situation()], wins: [w, own, win()], activities: [walk, did()] };
  expect(linkedTo(m.id, all)).toEqual([
    { table: "situations", id: "s" },
    { table: "wins", id: "w" },
    { table: "wins", id: "x" },
    { table: "activities", id: "d" },
  ]);
  expect(linkedTo("s", all)).toEqual([{ table: "wins", id: "w" }]);
});
