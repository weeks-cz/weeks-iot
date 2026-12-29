import { expect, test, type Page } from "@playwright/test";

/**
 * Místa, kde lekce 1 dětem doopravdy nešla (průchod 29. 12. 2026).
 *
 * Běží na `/nahled/…`: bere lekci z kódu, nepotřebuje databázi a nic neměří.
 * Zápisy jsou pro jistotu blokované i tak.
 */
async function openWiring(page: Page) {
  await page.route(/\/rest\/v1\//, (route) => route.abort());
  await page.goto("/nahled/iot/rozsvit-ledku/");
  const cookies = page.getByRole("button", { name: "Odmítnout vše" });
  await cookies.click({ timeout: 10_000 }).catch(() => {});
  const start = page.getByRole("button", { name: /Jdu zapojovat/ });
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();
  await expect(page.locator("[data-comp-id]")).toHaveCount(2, { timeout: 30_000 });
  await page.waitForTimeout(700); // dojezd stránky na nadpis kroku
}

async function centre(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`není vidět: ${selector}`);
  return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
}

const SUGGESTED = "button[aria-pressed].border-cta-500";

test.describe("notebook", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("hned po položení součástky chytne první klepnutí na pin", async ({ page }) => {
    await openWiring(page);
    for (const [i, count] of [3, 4].entries()) {
      const card = await centre(page, SUGGESTED);
      const board = await centre(page, "[data-comp-id]");
      await page.mouse.move(card.cx, card.cy);
      await page.mouse.down();
      await page.mouse.move(board.x + board.width * (0.35 + 0.25 * i), board.y + board.height * 0.3, { steps: 8 });
      await page.mouse.up();
      await expect(page.locator("[data-comp-id]")).toHaveCount(count);
      await page.waitForTimeout(500);
    }
    await expect(page.locator(".step-instruction").first()).toHaveText("pin 8 → rezistor");
    const dots = page.locator("[data-comp-id] span.animate-pulse.bg-cta-500");
    for (const dot of [dots.first(), dots.last()]) {
      const b = (await dot.boundingBox())!;
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    }
    await expect(page.locator(".step-instruction").first()).toHaveText("rezistor → červená LED +");
  });

  test("po chvíli bez postupu nabídne krok udělat za dítě", async ({ page }) => {
    await openWiring(page);
    const help = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
    await expect(help).toHaveCount(0);
    await expect(help).toBeInViewport({ timeout: 30_000 });
    await help.click();
    await expect(page.locator("[data-comp-id]")).toHaveCount(3);
  });

  test("po úspěchu je vidět svítící LED i tlačítko dál", async ({ page }) => {
    await openWiring(page);
    const hint = page.getByRole("button", { name: /Nevím si rady|Poradit víc/ });
    while (await hint.count()) await hint.first().click();
    const next = page.getByRole("button", { name: /Napsat program/ }).filter({ visible: true });
    const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
    for (let i = 0; i < 10 && !(await next.count()); i++) await assist.first().click();
    await next.click();
    await expect(page.locator(".blocklyFlyout .blocklyDraggable").first()).toBeVisible({ timeout: 30_000 });
    while (await hint.count()) await hint.first().click();
    await page.getByRole("button", { name: "Ukázat řešení" }).click();
    await page.getByRole("button", { name: "Poskládat řešení do bloků" }).click();
    await page.getByRole("button", { name: "Spustit", exact: true }).click();
    await expect(page.getByRole("button", { name: /Mám hotovo/ })).toBeInViewport({ ratio: 1, timeout: 15_000 });
    // Hlavička stránky překrývá horních 65 px.
    const ledTop = async () => (await page.locator("wokwi-led svg").first().boundingBox())!.y;
    await expect.poll(ledTop).toBeGreaterThan(65);
  });
});

for (const [name, viewport, dx, dy] of [
  ["tablet", { width: 820, height: 1180 }, 330, -60],
  ["telefon", { width: 390, height: 844 }, 0, 190],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("součástka jde přetáhnout prstem", async ({ page }) => {
      await openWiring(page);
      const card = await centre(page, SUGGESTED);
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      await touch("touchStart", card.cx, card.cy);
      for (let i = 1; i <= 12; i++) {
        await touch("touchMove", card.cx + (dx * i) / 12, card.cy + (dy * i) / 12);
        await page.waitForTimeout(16);
      }
      await touch("touchEnd");
      await expect(page.locator("[data-comp-id]")).toHaveCount(3);
    });
  });
}

test.describe("telefon – program", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("je vidět nabídka i program, kam se bloky přetahují", async ({ page }) => {
    await openWiring(page);
    const hint = page.getByRole("button", { name: /Nevím si rady|Poradit víc/ });
    while (await hint.count()) await hint.first().click();
    const next = page.getByRole("button", { name: /Napsat program/ }).filter({ visible: true });
    const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
    for (let i = 0; i < 10 && !(await next.count()); i++) await assist.first().click();
    await expect(next).toHaveCount(1); // jedno tlačítko dál, ne dvě
    await next.click();
    const target = page.locator(".blocklyBlockCanvas .blocklyText", { hasText: "pak pořád dokola" }).last();
    await expect(target).toBeVisible({ timeout: 30_000 });
    const host = (await page.locator(".injectionDiv").boundingBox())!;
    const label = (await target.boundingBox())!;
    // Vpravo od popisku musí být místo, kam blok pustit.
    expect(label.x + label.width + 60).toBeLessThan(host.x + host.width);

    // Bloky jsou tlačítka nad programem; klepnutí blok položí do plochy.
    const chips = page.getByRole("list", { name: "Bloky" }).getByRole("button");
    await expect(chips).toHaveCount(2);
    const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
    const before = await blocks.count();
    await chips.first().tap();
    await expect(blocks).toHaveCount(before + 1);
    // Nový blok i místo, kam patří, musí být vidět najednou.
    await expect(blocks.last()).toBeInViewport({ ratio: 1 });
    await expect(target).toBeInViewport({ ratio: 1 });

    // Po úspěchu musí být vidět svítící LED i tlačítko dál, ne jen tlačítko.
    while (await hint.count()) await hint.first().click();
    await page.getByRole("button", { name: "Ukázat řešení" }).click();
    await page.getByRole("button", { name: "Poskládat řešení do bloků" }).click();
    await page.getByRole("button", { name: "Spustit", exact: true }).click();
    const done = page.getByRole("button", { name: /Mám hotovo/ });
    await expect(done).toBeInViewport({ ratio: 1, timeout: 15_000 });
    // Samotný <wokwi-led> nemá v rozložení rozměr, měří se jeho kresba.
    await expect(page.locator("wokwi-led svg").first()).toBeInViewport({ ratio: 0.95 });
  });
});

test("rozdělaná práce uložená starou verzí se neztratí", async ({ page }) => {
  await page.route(/\/rest\/v1\//, (route) => route.abort());
  // Tvar, jaký ukládala verze před 29. 12. 2026 (`draft.ts`, klíč v1).
  await page.addInitScript(() => {
    const comp = (id: string, type: string, x: number, y: number) => ({ id, type, x, y, rotation: 0 });
    localStorage.setItem(
      "weeks.lesson-draft.v1.rozsvit-ledku",
      JSON.stringify({
        code: "int led = 8;",
        circuit: {
          comps: [comp("b", "breadboard-half", 32, 32), comp("a", "arduino-uno", 32, 304), comp("l", "led-red", 640, 32)],
          wires: [],
        },
      }),
    );
  });
  await page.goto("/nahled/iot/rozsvit-ledku/");
  await page.getByRole("button", { name: /Pokračovat, kde jsem skončil/ }).click();
  await expect(page.locator("[data-comp-id]")).toHaveCount(3, { timeout: 30_000 });
  await expect(page.locator(".step-instruction").first()).toHaveText("Polož na desku: rezistor");
});
