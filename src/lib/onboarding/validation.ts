import type { HrcmScores } from "@/types/database";
import type { InterviewMessage } from "@/lib/onboarding/constants";

export function clampScore(value: unknown, fallback = 5): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(10, Math.round(num)));
}

export function sanitizeHrcmScores(input: unknown): Required<HrcmScores> {
  const obj = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  return {
    health: clampScore(obj.health, 5),
    relationships: clampScore(obj.relationships, 5),
    career: clampScore(obj.career, 5),
    money: clampScore(obj.money, 5),
  };
}

export function sanitizeStringArray(input: unknown, maxItems = 12): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizeHistory(input: unknown): InterviewMessage[] {
  if (!Array.isArray(input)) return [];
  const out: InterviewMessage[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const msg = raw as Record<string, unknown>;
    const role = msg.role === "assistant" ? "assistant" : msg.role === "user" ? "user" : null;
    const content = String(msg.content ?? "").trim().slice(0, 1500);
    if (!role || !content) continue;
    out.push({
      role,
      content,
      focusArea:
        typeof msg.focusArea === "string"
          ? msg.focusArea.trim().slice(0, 60)
          : undefined,
    });
  }
  return out;
}
