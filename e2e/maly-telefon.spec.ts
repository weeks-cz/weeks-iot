import { devices, expect, test, type Page } from "@playwright/test";
import { finishWiring, revealHints, wiringProgress } from "./wiring";

/**
 * Drobnosti z nezávislého testu kurzu 2 a lekce 1, na alarmu: má nejvíc bloků
 * i součástek. Běží na /nahled (nic se nezapisuje) a zápisy jsou zablokované.
 */

/* Android: podle něj Blockly otevírá okno pro číslo místo psaní do bloku. */
const PHONE = {
  userAgent: devices["Pixel 7"].userAgent,
  viewport: { width: 360, height: 640 },
  hasTouch: true,
  isMobile: true,
};

async function openAlarm(page: Page) {
  await page.route(/\/rest\/v1\/|supabase\.co/, (route) => route.abort());
  await page.goto("/nahled/iot-2/alarm/");
  await page.getByRole("button", { name: "Odmítnout vše" }).tap();
  await page.getByRole("button", { name: /Jdu na to/ }).tap();
  await page.getByRole("button", { name: /Jdu zapojovat/ }).tap();
  await page.locator("[data-comp-id]").first().waitFor();
}

async function openProgram(page: Page) {
  await openAlarm(page);
  await revealHints(page);
  await finishWiring(page);
  await page.getByRole("button", { name: /Napsat program/ }).filter({ visible: true }).tap();
}

/** Počká, až stránka přestane plynule rolovat. */
const settled = (page: Page) =>
  page.evaluate(async () => {
    let last = -1;
    for (let still = 0; still < 15; ) {
      await new Promise(requestAnimationFrame);
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
    }
  });

test.describe("nízký telefon", () => {
  test.use(PHONE);

  test("pomoc po 25 s neposune plochu pod prstem", async ({ page }) => {
    await page.clock.install();
    await openAlarm(page);
    await settled(page);
    const top = () =>
      page.locator("[data-lesson-surface]").evaluate((el) => el.getBoundingClientRect().top);
    const before = await top();
    await page.clock.fastForward(26_000);
    await expect(page.getByRole("button", { name: "Zapoj tenhle krok za mě" })).toBeVisible();
    expect(await top()).toBe(before);
  });

  test("po posledním drátku je vidět „Napsat program“, po úspěchu LED i „Mám hotovo“", async ({
    page,
  }) => {
    await openAlarm(page);
    await revealHints(page);
    await finishWiring(page, 1);
    // Dítě kouká na spodek plochy; karta „Hotovo!“ je nad ní.
    await page.locator("[data-lesson-surface]").evaluate((el) =>
      window.scrollBy({ top: el.getBoundingClientRect().bottom - window.innerHeight, behavior: "instant" }),
    );
    const { total } = await wiringProgress(page);
    await page
      .getByRole("button", { name: "Zapoj tenhle krok za mě" })
      .first()
      .evaluate((el) => (el as HTMLElement).click());
    await expect.poll(async () => (await wiringProgress(page)).done).toBe(total);
    await settled(page);

    const HEADER = 65;
    const next = page.getByRole("button", { name: /Napsat program/ }).filter({ visible: true });
    await expect(next).toBeInViewport({ ratio: 1 });
    expect((await next.boundingBox())!.y).toBeGreaterThanOrEqual(HEADER);

    await next.tap();
    await revealHints(page);
    await page.getByRole("button", { name: "Ukázat řešení" }).tap();
    await page.getByRole("button", { name: "Poskládat řešení do bloků" }).tap();
    await page.getByRole("button", { name: "Spustit", exact: true }).tap();
    const done = page.getByRole("button", { name: /Mám hotovo/ });
    await expect(done).toBeVisible({ timeout: 15_000 });
    await settled(page);
    await expect(done).toBeInViewport({ ratio: 1 });
    expect((await page.locator("wokwi-led svg").first().boundingBox())!.y).toBeGreaterThanOrEqual(HEADER);
  });

  test("všechny bloky naklepané najednou jsou vidět, lupa ani koš nic nezakrývá", async ({ page }) => {
    await openProgram(page);
    const chips = page.getByRole("list", { name: "Bloky" }).getByRole("button");
    await expect(chips.first()).toBeVisible({ timeout: 20_000 });
    const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
    for (let i = 0; i < (await chips.count()); i++) {
      const before = await blocks.count();
      await chips.nth(i).tap();
      await expect(blocks).toHaveCount(before + 1);
    }
    await settled(page);

    const hidden = await page.evaluate(() => {
      const rects = [...document.querySelectorAll(".blocklyBlockCanvas > .blocklyDraggable")].map(
        (b) => b.querySelector(".blocklyPath")!.getBoundingClientRect(),
      );
      const share = (a: DOMRect, b: DOMRect) => {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return w > 0 && h > 0 ? (w * h) / (a.width * a.height) : 0;
      };
      return Math.max(...rects.flatMap((a, i) => rects.slice(i + 1).map((b) => share(a, b))));
    });
    expect(hidden).toBeLessThan(0.25);
    await expect(page.locator(".blocklyZoom")).toHaveCount(0);
    await expect(page.locator(".blocklyTrash")).toHaveCSS("pointer-events", "none");
  });

  test("číslo v bloku se mění v okně uprostřed obrazovky", async ({ page }) => {
    await openProgram(page);
    const field = page.locator(".blocklyBlockCanvas .blocklyNumberField", { hasText: "12" });
    await field.tap({ timeout: 20_000 });
    const dialog = page.getByRole("dialog").filter({ hasText: "Nové číslo" });
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - 180)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - 320)).toBeLessThan(2);
    await dialog.getByRole("textbox").fill("7");
    await dialog.getByRole("button", { name: "Hotovo" }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".blocklyBlockCanvas .blocklyNumberField", { hasText: "7" })).toHaveCount(1);
  });

  test("blok jde na telefonu smazat přetažením do koše", async ({ page }) => {
    await openProgram(page);
    await page.getByRole("list", { name: "Bloky" }).getByRole("button").first().tap({ timeout: 20_000 });
    const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
    await expect(blocks).toHaveCount(2);
    await settled(page);
    const from = (await blocks.last().locator(".blocklyPath").first().boundingBox())!;
    const trash = (await page.locator(".blocklyTrash").boundingBox())!;
    await touchDrag(page, [from.x + 8, from.y + 10], [
      trash.x + trash.width / 2,
      trash.y + trash.height / 2,
    ]);
    await expect(blocks).toHaveCount(1);
  });
});

/* Nový blok ležel spodkem pod vodorovným posuvníkem plochy. Kdo ho chytil
   za střed nebo níž, chytil posuvník a blok zůstal ležet. */
for (const viewport of [PHONE.viewport, { width: 390, height: 844 }]) {
  test.describe(`nový blok ${viewport.width}×${viewport.height}`, () => {
    test.use({ ...PHONE, viewport });

    test("jde chytit za střed i za spodní část", async ({ page }) => {
      test.setTimeout(120_000);
      await openProgram(page);
      const chips = page.getByRole("list", { name: "Bloky" }).getByRole("button");
      await expect(chips.first()).toBeVisible({ timeout: 20_000 });
      const blocks = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
      const missed: string[] = [];
      for (let i = 0; i < (await chips.count()); i++) {
        for (const part of [0.5, 0.7]) {
          await chips.nth(i).tap();
          await expect(blocks).toHaveCount(2);
          await settled(page);
          const box = (await blocks.last().locator(".blocklyPath").first().boundingBox())!;
          const trash = (await page.locator(".blocklyTrash").boundingBox())!;
          const bin: [number, number] = [trash.x + trash.width / 2, trash.y + trash.height / 2];
          // Vysoký blok má uprostřed díru na příkazy, drží se za levý okraj.
          const x = box.x + (box.height > 60 ? 6 : 14);
          await touchDrag(page, [x, box.y + box.height * part], bin);
          if ((await blocks.count()) === 1) continue;
          missed.push(`${await chips.nth(i).innerText()} v ${part * 100} %`);
          await touchDrag(page, [x, box.y + 8], bin);
          await expect(blocks).toHaveCount(1);
        }
      }
      expect(missed).toEqual([]);
    });
  });
}

test.describe("tablet", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test("nabídka bloků se posune tahem po bloku a tah do strany blok vytáhne", async ({ page }) => {
    await openProgram(page);
    const menu = page.locator(".blocklyFlyout .blocklyBlockCanvas > .blocklyDraggable");
    await expect(menu.first()).toBeVisible({ timeout: 20_000 });
    const surface = (await page.locator(".injectionDiv").boundingBox())!;
    const bottomOf = async () => {
      const b = (await menu.last().boundingBox())!;
      return b.y + b.height;
    };
    const edge = surface.y + surface.height;
    expect(await bottomOf()).toBeGreaterThan(edge);

    const grip = (await menu.nth(3).boundingBox())!;
    await touchDrag(page, [grip.x + 12, grip.y + 12], [grip.x + 14, surface.y + 20]);
    await touchDrag(page, [grip.x + 12, edge - 60], [grip.x + 14, surface.y + 20]);
    await expect.poll(bottomOf).toBeLessThanOrEqual(edge + 1);

    const program = page.locator(".blocklyBlockCanvas > .blocklyDraggable:has-text('Program pro Arduino')");
    await expect(program).toHaveCount(1);
    const all = page.locator(".blocklyBlockCanvas > .blocklyDraggable");
    const before = await all.count();
    const last = (await menu.last().boundingBox())!;
    await touchDrag(page, [last.x + 10, last.y + 10], [560, surface.y + 300]);
    await expect(all).toHaveCount(before + 1);
  });
});

async function touchDrag(page: Page, from: [number, number], to: [number, number]) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await send("touchStart", ...from);
  for (let i = 1; i <= 14; i++) {
    await send(
      "touchMove",
      from[0] + ((to[0] - from[0]) * i) / 14,
      from[1] + ((to[1] - from[1]) * i) / 14,
    );
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(150);
  await send("touchEnd");
}
