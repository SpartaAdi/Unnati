import { test as base, expect } from "@playwright/test";

/** Every test fails on a console error or an uncaught page error. */
export const test = base.extend<{ expectedErrors: RegExp[]; watchErrors: void }>({
  expectedErrors: [[], { option: true }],
  watchErrors: [
    async ({ page, expectedErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await use();
      expect(errors.filter((e) => !expectedErrors.some((x) => x.test(e)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
