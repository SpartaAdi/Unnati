import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearDraft, draftNames, readDraft, writeDraft } from "@/lib/store/drafts";

function memoryStorage() {
  const map = new Map<string, string>();
  const methods = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
  // Like a browser: saved names are listed, methods are not.
  return new Proxy(methods, {
    ownKeys: () => [...map.keys()],
    getOwnPropertyDescriptor: (_target, key) =>
      map.has(key as string)
        ? { enumerable: true, configurable: true, value: map.get(key as string) }
        : undefined,
  });
}
let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

it("keeps a draft under its own key until it is cleared", () => {
  localStorage.setItem("theme", "dark");
  writeDraft("good-thing", { text: "मैं ठीक हूँ\n🙂", from: "" });
  writeDraft("other", { text: "second", from: "first" });
  expect(Object.keys(storage)).toEqual(["theme", "unnati:draft:good-thing", "unnati:draft:other"]);
  expect(draftNames()).toEqual(["good-thing", "other"]);
  expect(readDraft("good-thing")?.text).toBe("मैं ठीक हूँ\n🙂");
  clearDraft("good-thing");
  expect(readDraft("good-thing")).toBeNull();
  expect(readDraft("other")).toEqual({ text: "second", from: "first" });
});

it("leaves nothing behind when there is nothing new to keep", () => {
  writeDraft("a", { text: "x", from: "" });
  writeDraft("a", { text: "", from: "" });
  writeDraft("b", { text: "x", from: "saved" });
  writeDraft("b", { text: "saved", from: "saved" });
  expect(draftNames()).toEqual([]);
});

it("keeps older text until it is used, even if nothing new was typed", () => {
  writeDraft("a", { text: "saved", from: "saved", older: "typed before" });
  expect(readDraft("a")?.older).toBe("typed before");
});

it("carries on when the browser refuses storage", () => {
  const refuse = () => {
    throw new DOMException("no", "QuotaExceededError");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
  expect(() => writeDraft("a", { text: "x", from: "" })).not.toThrow();
  expect(readDraft("a")).toBeNull();
  expect(() => clearDraft("a")).not.toThrow();
});
