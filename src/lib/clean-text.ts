/**
 * Strips raw Markdown syntax (**, *, #, backticks) from AI responses and
 * previously stored database strings so UI always renders clean plain text.
 */
export function cleanText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/(^|\s)\*([^*\n]+)\*(?=$|\s|[.,!?;:)])/g, "$1$2")
    .replace(/\*/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function cleanDeep<T>(value: T): T {
  if (typeof value === "string") {
    return cleanText(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cleanDeep(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = cleanDeep(v);
    }
    return out as T;
  }
  return value;
}
