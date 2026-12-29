import { expect, test, type Page } from "@playwright/test";

/**
 * V6: po přetažení součástky z palety myší se ztrácel první klik na pin.
 * Plocha čekala na `click`, který po tahu z palety nepřišel, a teprve
 * druhý klik drátek začal. Používá /nahled a zahodí každý zápis.
 */

test.use({ viewport: { width: 1366, height: 768 } });

async function readOnly(page: Page) {
  await page.route("**/*", (route) => {
    const req = route.request();
    if (/supabase\.co|\/rest\/v1\//.test(req.url())) return route.abort();
    const method = req.method();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return route.continue();
    return route.abort();
  });
}

test("V6: po přetažení z palety začne drátek prvním klikem", async ({ page }) => {
  await readOnly(page);
  await page.goto("/nahled/iot-2/stmivac/");
  const cookies = page.getByRole("dialog", { name: "Nastavení cookies" });
  await cookies.waitFor({ state: "visible", timeout: 5_000 }).catch(() => {});
  if (await cookies.isVisible().catch(() => false)) {
    await cookies.getByRole("button", { name: "Odmítnout vše" }).click();
  }
  await page.getByRole("button", { name: /Jdu na to/ }).click();
  await page.getByRole("button", { name: /Jdu zapojovat/ }).click();
  await page.locator("[data-comp-id]").first().waitFor();

  const surface = page.locator("[data-lesson-surface]");
  await surface.scrollIntoViewIfNeeded();
  const area = (await surface.boundingBox())!;
  const card = page.getByRole("button", { name: /Potenciometr/ }).first();
  const from = (await card.boundingBox())!;

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const to = { x: area.x + area.width * 0.75, y: area.y + area.height * 0.3 };
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(
      from.x + from.width / 2 + ((to.x - from.x - from.width / 2) * i) / 12,
      from.y + from.height / 2 + ((to.y - from.y - from.height / 2) * i) / 12,
    );
  }
  await page.mouse.up();
  await expect(page.locator("[data-comp-id]").filter({ has: page.locator("wokwi-potentiometer") })).toHaveCount(1);

  // Jeden klik na 5V Arduina musí drátek začít.
  const pin = page.getByRole("button", { name: /Začít drátek z: Arduino Uno — 5V/ });
  await pin.scrollIntoViewIfNeeded();
  const p = (await pin.boundingBox())!;
  await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
  await expect(page.getByRole("button", { name: /Zrušit drátek z: Arduino Uno — 5V/ })).toHaveCount(1);
});
