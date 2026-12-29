import { expect, test, type Page } from "@playwright/test";

/**
 * Stránka pro učitele (/pro-ucitele) z mailu školám.
 *
 * Prohlížeč smí jen číst: cokoli jiného než GET/HEAD/OPTIONS se zahodí,
 * aby zkouška nezapsala měření do databáze.
 */
const UTM =
  "utm_source=skola&utm_medium=email&utm_campaign=vlna2-2027-01&utm_content=zs-test";

async function readOnly(page: Page) {
  await page.addInitScript(() => {
    navigator.sendBeacon = () => true;
  });
  await page.route("**/*", (route) =>
    ["GET", "HEAD", "OPTIONS"].includes(route.request().method())
      ? route.continue()
      : route.abort(),
  );
}

const attribution = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("ucebna.anon.v1") ?? "{}").attribution ?? null,
  );

test("UTM z mailu vydrží až do první lekce", async ({ page }) => {
  await readOnly(page);
  await page.goto(`/pro-ucitele/?${UTM}`);
  const expected = {
    utmSource: "skola",
    utmMedium: "email",
    utmCampaign: "vlna2-2027-01",
    utmContent: "zs-test",
  };
  await expect.poll(() => attribution(page)).toMatchObject(expected);

  await page.locator("main").getByRole("link", { name: "Otevřít první lekci" }).click();
  await page.waitForURL(/\/kurz\/iot\/rozsvit-ledku\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rozsviť LEDku");
  expect(await attribution(page)).toMatchObject(expected);
});

test("podklady jdou stáhnout a stránka se indexuje", async ({ request }) => {
  const html = await (await request.get("/pro-ucitele/")).text();
  expect(html).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
  expect(html).toContain("45\u00a0minut");

  const files = [...new Set(html.match(/\/materialy\/[\w-]+\.pdf/g))];
  expect(files).toHaveLength(3);
  for (const file of files) {
    const response = await request.get(file);
    expect(response.status(), file).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
  }
});

test("na telefonu nic nepřetéká do strany", async ({ page }) => {
  await readOnly(page);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/pro-ucitele/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${width} px`).toBe(0);
  }
});
