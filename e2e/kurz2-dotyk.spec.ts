import { expect, test, type Page } from "@playwright/test";

/**
 * Kurz 2 prstem na telefonu (390 × 844, dotyk).
 *
 * Hlídá tři chyby, kvůli kterým nezávislý test kurzu 2 skončil verdiktem NE:
 *  - B1: drátek na nožičku potenciometru nešel prstem dotáhnout (Wokwi
 *    knoflík při dotyku volá preventDefault, takže prohlížeč nepošle click),
 *  - B2: Arduino šlo omylem smazat,
 *  - B3: na úzkém displeji nešel program složit z bloků (vodorovná nabídka
 *    Blockly se prstem neposouvala).
 *
 * Používá /nahled (postup se nezapisuje) a v prohlížeči zahodí každý zápis.
 */

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

async function readOnly(page: Page) {
  await page.route("**/*", (route) => {
    const req = route.request();
    if (/supabase\.co|\/rest\/v1\//.test(req.url())) return route.abort();
    const method = req.method();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return route.continue();
    return route.abort();
  });
}

async function openWiring(page: Page, lesson: string) {
  await readOnly(page);
  await page.goto(`/nahled/iot-2/${lesson}/`);
  const cookies = page.getByRole("dialog", { name: "Nastavení cookies" });
  await cookies.waitFor({ state: "visible", timeout: 5_000 }).catch(() => {});
  if (await cookies.isVisible().catch(() => false)) {
    await cookies.getByRole("button", { name: "Odmítnout vše" }).tap();
  }
  await page.getByRole("button", { name: /Jdu na to/ }).tap();
  await page.getByRole("button", { name: /Jdu zapojovat/ }).tap();
  await page.locator("[data-comp-id]").first().waitFor();
  const hint = page.getByRole("button", { name: /Nevím si rady|Poradit víc/ });
  while (await hint.count()) await hint.first().tap();
}

async function progress(page: Page): Promise<number> {
  const label = await page
    .locator('[role=progressbar][aria-label^="Zapojeno"]')
    .getAttribute("aria-label");
  return Number(label?.match(/(\d+) z/)?.[1] ?? 0);
}

/** Blikající tečky průvodce: [komponenta, střed na obrazovce, popis]. */
async function blinking(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-comp-id] button")]
      .filter((b) => b.querySelector("span.animate-pulse"))
      .map((b) => {
        const r = b.getBoundingClientRect();
        return {
          comp: (b.closest("[data-comp-id]") as HTMLElement).dataset.compId!,
          label: b.getAttribute("aria-label") ?? "",
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
        };
      }),
  );
}

/**
 * Poloha posledního bloku a plochy programu, až stránka dojede k bloku.
 *
 * Obě čtení v jednom okamžiku: stránka se po klepnutí plynule posouvá a dva
 * dotazy `boundingBox()` po sobě porovnávaly blok s plochou o kus jinde.
 */
async function lastBlockInSurface(page: Page) {
  return page.evaluate(async () => {
    const read = () => {
      const block = [...document.querySelectorAll(".blocklyBlockCanvas > .blocklyDraggable")].at(-1)!;
      const b = block.getBoundingClientRect();
      const s = document.querySelector(".blocklySvg")!.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, surfaceTop: s.top, surfaceBottom: s.bottom };
    };
    let last = read();
    for (let still = 0; still < 15; ) {
      await new Promise(requestAnimationFrame);
      const now = read();
      still = now.top === last.top && now.surfaceTop === last.surfaceTop ? still + 1 : 0;
      last = now;
    }
    return last;
  });
}

test("B1: drátek na nožičku potenciometru jde dotáhnout prstem", async ({ page }) => {
  await openWiring(page, "stmivac");
  const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });

  // Rozmístění a kroky bez knoflíku zapojí průvodce, první drátek na knoflík prstem.
  for (let i = 0; i < 20; i++) {
    const dots = await blinking(page);
    if (dots.some((d) => /Potenciometr/.test(d.label)) && new Set(dots.map((d) => d.comp)).size > 1) break;
    await assist.tap();
    await page.waitForTimeout(150);
  }
  const before = await progress(page);
  // Dítě si plochu nejdřív posune do pohledu a klepne na tečku, kterou vidí.
  await page.locator("[data-lesson-surface]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const inView = (d: { y: number }) => d.y > 0 && d.y < 844 - 70;
  const dots = await blinking(page);
  const first = dots.find(inView) ?? dots[0]!;
  await page.touchscreen.tap(first.x, first.y);
  await page.waitForTimeout(400);
  // Začatý drátek posune plochu k cíli; pozici druhé tečky čteme znovu.
  const second = (await blinking(page)).find((d) => d.comp !== first.comp)!;
  expect(inView(second)).toBe(true);
  await page.touchscreen.tap(second.x, second.y);

  await expect.poll(() => progress(page)).toBe(before + 1);
});

test("B2: Arduino nejde smazat ani omylem", async ({ page }) => {
  await openWiring(page, "stmivac");
  const arduino = page.locator("[data-comp-id]").filter({ has: page.locator("wokwi-arduino-uno") });
  const hit = arduino.locator("[data-hit-area]");
  const box = (await hit.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 3);

  await expect(page.getByRole("button", { name: /Smazat/ })).toHaveCount(0);
  await page.keyboard.press("Delete");
  await page.keyboard.press("Backspace");
  await expect(arduino).toHaveCount(1);
});

test("B3: na telefonu se program skládá z bloků klepnutím", async ({ page }) => {
  await openWiring(page, "stmivac");
  const next = page.getByRole("button", { name: /Napsat program/ });
  const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
  for (let i = 0; i < 30 && !(await next.count()); i++) await assist.tap();
  await next.tap();

  const chips = page.getByRole("list", { name: "Bloky" }).getByRole("button");
  await expect(chips.first()).toBeVisible({ timeout: 20_000 });
  expect(await chips.count()).toBeGreaterThanOrEqual(5);

  const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
  const before = await blocks.count();
  await chips.filter({ hasText: "přečti analogový pin" }).tap();
  await expect(blocks).toHaveCount(before + 1);

  // Nový blok leží viditelně v ploše programu, ne mimo výřez.
  const added = await lastBlockInSurface(page);
  expect(added.top).toBeGreaterThanOrEqual(added.surfaceTop);
  expect(added.bottom).toBeLessThanOrEqual(added.surfaceBottom);

  // Stránka se sériovým monitorem nepřetéká do šířky (dřív 420 px).
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("B3: celý je vidět každý přidaný blok, i vysoké „když“", async ({ page }) => {
  await openWiring(page, "alarm");
  const next = page.getByRole("button", { name: /Napsat program/ });
  const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
  for (let i = 0; i < 30 && !(await next.count()); i++) await assist.tap();
  await next.tap();

  const chips = page.getByRole("list", { name: "Bloky" }).getByRole("button");
  await expect(chips.first()).toBeVisible({ timeout: 20_000 });
  const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
  for (let i = 0; i < (await chips.count()); i++) {
    const before = await blocks.count();
    await chips.nth(i).tap();
    await expect(blocks).toHaveCount(before + 1);
    const added = await lastBlockInSurface(page);
    const name = await chips.nth(i).innerText();
    expect(added.top, name).toBeGreaterThanOrEqual(added.surfaceTop);
    expect(added.bottom, name).toBeLessThanOrEqual(added.surfaceBottom);
    expect(added.bottom, name).toBeLessThanOrEqual(844);
  }
});

test.describe("tablet", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("V7: prázdná část lišty výběru nespolkne klepnutí na plochu", async ({ page }) => {
    await openWiring(page, "alarm");
    const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
    // Položit součástky (průvodce), pak vybrat jednu klepnutím.
    for (let i = 0; i < 4; i++) await assist.tap();
    const led = page.locator("[data-comp-id]").filter({ has: page.locator("wokwi-led") }).first();
    await page.locator("[data-lesson-surface]").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Ukázat celý obvod" }).tap();
    await page.waitForTimeout(300);
    const box = (await led.locator("[data-hit-area]").boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    const del = page.getByRole("button", { name: /Smazat/ });
    await expect(del).toHaveCount(1);

    // Místo v obalu tlačítek, kde žádné tlačítko není: musí patřit ploše.
    const owner = await del.evaluate((btn) => {
      const bar = btn.parentElement!;
      const r = bar.getBoundingClientRect();
      const kids = [...bar.children].map((c) => c.getBoundingClientRect());
      for (let x = r.right - 4; x > r.left; x -= 8) {
        for (let y = r.top + 4; y < r.bottom; y += 8) {
          if (kids.some((k) => x >= k.left && x <= k.right && y >= k.top && y <= k.bottom)) continue;
          const top = document.elementFromPoint(x, y);
          return top === bar ? "obal" : top?.closest("[data-lesson-surface]") ? "plocha" : "jine";
        }
      }
      return "bez-mista";
    });
    expect(owner).toBe("plocha");
  });
});
