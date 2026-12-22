import { expect, test } from "./test";

for (const path of ["/", "/today", "/blueprint", "/trends", "/me", "/pulse"]) {
  test(`${path} opens`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Unnati");
  });
}

test("an unknown address is not found", async ({ request }) => {
  expect((await request.get("/nope")).status()).toBe(404);
});
