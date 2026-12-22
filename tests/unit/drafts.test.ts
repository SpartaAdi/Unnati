import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearDraft, readDraft, writeDraft } from "@/lib/store/drafts";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    keys: () => [...map.keys()],
  };
}
let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

it("keeps a draft under its own key until it is cleared", () => {
  writeDraft("good-thing", "मैं ठीक हूँ\n🙂");
  writeDraft("other", "second");
  expect(storage.keys()).toEqual(["unnati:draft:good-thing", "unnati:draft:other"]);
  expect(readDraft("good-thing")).toBe("मैं ठीक हूँ\n🙂");
  clearDraft("good-thing");
  expect(readDraft("good-thing")).toBe("");
  expect(readDraft("other")).toBe("second");
});

it("leaves nothing behind for an empty draft", () => {
  writeDraft("a", "x");
  writeDraft("a", "");
  expect(storage.keys()).toEqual([]);
});

it("carries on when the browser refuses storage", () => {
  const refuse = () => {
    throw new DOMException("no", "QuotaExceededError");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
  expect(() => writeDraft("a", "x")).not.toThrow();
  expect(readDraft("a")).toBe("");
  expect(() => clearDraft("a")).not.toThrow();
});
