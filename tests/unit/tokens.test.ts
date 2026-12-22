import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOKENS, type TokenName } from "@/lib/tokens";

const css = readFileSync("src/app/globals.css", "utf8");

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function cssVars(selector: string) {
  const block = css.split(`${selector} {`)[1].split("}")[0];
  return Object.fromEntries(
    [...block.matchAll(/--([a-z-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2].toUpperCase()]),
  );
}

describe.each([
  ["light", ":root"],
  ["dark", '[data-theme="dark"]'],
] as const)("%s", (theme, selector) => {
  const t = TOKENS[theme];
  const pairs: [TokenName, TokenName, number][] = [
    ["ink", "ground", 4.5],
    ["ink", "soft", 4.5],
    ["ink", "sky", 4.5],
    ["muted", "ground", 4.5],
    ["muted", "soft", 4.5],
    ["onAction", "action", 4.5],
    ["good", "ground", 3],
    ["good", "soft", 3],
    ["tough", "ground", 3],
    ["tough", "soft", 3],
  ];
  it.each(pairs)("%s on %s reads clearly", (fg, bg, min) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });

  it("matches the stylesheet", () => {
    const expected = Object.fromEntries(
      Object.entries(t).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), v.toUpperCase()]),
    );
    expect(cssVars(selector)).toEqual(expected);
  });
});
