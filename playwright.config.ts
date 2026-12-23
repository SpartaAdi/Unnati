import { defineConfig } from "@playwright/test";

/** Two runs at once need two ports: E2E_PORT=3101 npm run e2e -- ... */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const iphone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};
const mac = { viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["dot"]],
  timeout: 20_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    actionTimeout: 5_000,
    serviceWorkers: "block",
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
  },
  projects: [
    { name: "iphone-light", use: { ...iphone, colorScheme: "light" } },
    { name: "iphone-dark", use: { ...iphone, colorScheme: "dark" } },
    { name: "mac-light", use: { ...mac, colorScheme: "light" } },
    { name: "mac-dark", use: { ...mac, colorScheme: "dark" } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/icons/icon.svg`,
    reuseExistingServer: false,
  },
});
