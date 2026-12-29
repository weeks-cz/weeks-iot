import { expect, test, type Page } from "@playwright/test";
import { wiringProgress } from "./wiring";

/**
 * Kurz 3, lekce 1 „Bzučák pro dva“ – celý průchod jako dítě.
 *
 * Zapojuje se jen podle blikajících teček: žádná nápověda ani „Zapoj za mě“.
 * Hotový program se vloží do režimu Kód – skládání z bloků tenhle test
 * NEzkouší (tažení závisí na vnitřnostech Blockly); že bloky dají stejný
 * program, hlídají testy lekce.
 *
 * Běží na `/nahled` (kurz je skrytý a náhled databázi nepotřebuje) a zahodí
 * každý zápis.
 */

const PROGRAM = `int bzucak = 8;
int hrac1 = 7;
int hrac2 = 4;
void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(hrac1, INPUT_PULLUP);
  pinMode(hrac2, INPUT_PULLUP);
}
void loop() {
  if (digitalRead(hrac1) == LOW) { tone(bzucak, 262); }
  else if (digitalRead(hrac2) == LOW) { tone(bzucak, 880); }
  else { noTone(bzucak); }
}
`;

/** Kam se součástky položí, v roztečích od levého horního rohu desky (30 dírek na šířku). */
const PLACES = [
  { x: 24, y: 4.2 }, // bzučák
  { x: 7, y: 7 }, // tlačítko hráče 1 přes drážku
  { x: 17, y: 7 }, // tlačítko hráče 2 přes drážku
];

const done = async (page: Page) => (await wiringProgress(page)).done;

async function open(page: Page) {
  await page.route("**/*", (route) => {
    const req = route.request();
    if (/supabase\.co|\/rest\/v1\//.test(req.url())) return route.abort();
    return ["GET", "HEAD", "OPTIONS"].includes(req.method()) ? route.continue() : route.abort();
  });
  // Poslední výška tónu, kterou stránka poslala do reproduktoru.
  await page.addInitScript(() => {
    const original = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, start, constant) {
      if (value > 20) (window as { lastHz?: number }).lastHz = value;
      return original.call(this, value, start, constant);
    };
  });
  await page.goto("/nahled/iot-3/bzucak-pro-dva/");
  await page.getByRole("button", { name: "Odmítnout vše" }).click({ timeout: 10_000 }).catch(() => {});
  await page.getByRole("button", { name: /Jdu na to/ }).click();
  await page.getByRole("button", { name: /Jdu zapojovat/ }).click();
  await expect(page.locator("[data-comp-id]")).toHaveCount(2, { timeout: 30_000 });
  await page.waitForTimeout(700); // dojezd stránky na nadpis kroku
}

/** Blikající tečky, které jsou vidět a nic je nezakrývá. */
async function dots(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-comp-id] button")]
      .filter((b) => b.querySelector("span.animate-pulse"))
      .map((b) => {
        const r = b.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const seen = !!document.elementFromPoint(x, y)?.closest("[data-lesson-surface]");
        return { comp: b.closest<HTMLElement>("[data-comp-id]")!.dataset.compId!, x, y, seen };
      })
      .filter((d) => d.seen),
  );
}

for (const [name, viewport, touch] of [
  ["notebook myší", { width: 1366, height: 768 }, false],
  ["telefon prstem", { width: 390, height: 844 }, true],
  ["tablet prstem", { width: 820, height: 1180 }, true],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });

    test("lekce jde dojít jen po blikajících tečkách", async ({ page }) => {
      const tap = (x: number, y: number) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
      const centreSurface = () =>
        page.locator("[data-lesson-surface]").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

      await open(page);

      for (const [i, place] of PLACES.entries()) {
        const card = page.locator("button[aria-pressed].border-cta-500");
        await (touch ? card.tap() : card.click());
        await centreSurface();
        const board = (await page.locator("[data-comp-id]").first().boundingBox())!;
        const pitch = board.width / 30;
        await tap(board.x + place.x * pitch, board.y + place.y * pitch);
        await expect.poll(() => done(page)).toBe(i + 1);
      }

      const { total } = await wiringProgress(page);
      for (let step = PLACES.length; step < total; step++) {
        await page.waitForTimeout(350); // výřez dojíždí k dalšímu kroku
        await centreSurface();
        await expect.poll(async () => (await dots(page)).length).toBeGreaterThan(0);
        const from = (await dots(page))[0]!;
        await tap(from.x, from.y);
        await expect(page.getByRole("button", { name: /^Zrušit drátek/ })).toHaveCount(1);
        await page.waitForTimeout(350);
        const target = async () => (await dots(page)).find((d) => d.comp !== from.comp);
        await expect.poll(target).toBeTruthy();
        const to = (await target())!;
        await tap(to.x, to.y);
        await expect.poll(() => done(page)).toBe(step + 1);
      }

      await page.getByRole("button", { name: /Napsat program/ }).filter({ visible: true }).click();
      await page.getByRole("button", { name: "Kód", exact: true }).click();
      await page.locator("textarea").first().fill(PROGRAM);
      await page.getByRole("button", { name: "Spustit", exact: true }).click();
      await expect(page.getByRole("button", { name: /Mám hotovo/ })).toBeVisible({ timeout: 15_000 });

      // Každý hráč má svůj tón a po puštění je ticho.
      const buzzing = () =>
        page.locator("wokwi-buzzer").last().evaluate((el) => (el as HTMLElement & { hasSignal: boolean }).hasSignal);
      const buttons = page.locator("[data-comp-id]").filter({ has: page.locator("weeks-tact-switch") });
      const cdp = await page.context().newCDPSession(page);
      for (const [i, hz] of [262, 880].entries()) {
        const hit = buttons.nth(i).locator("[data-hit-area]");
        await hit.scrollIntoViewIfNeeded();
        const b = (await hit.boundingBox())!;
        const point = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        expect(await buzzing()).toBe(false);
        if (touch) await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        else {
          await page.mouse.move(point.x, point.y);
          await page.mouse.down();
        }
        await expect.poll(buzzing).toBe(true);
        await expect.poll(() => page.evaluate(() => (window as { lastHz?: number }).lastHz)).toBe(hz);
        if (touch) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        else await page.mouse.up();
        await expect.poll(buzzing).toBe(false);
      }

      // Dva hráči, dva prsty: kdo pustí, nesmí pustit i toho druhého.
      if (touch) {
        const lastHz = () => page.evaluate(() => (window as { lastHz?: number }).lastHz);
        const fingers = await Promise.all(
          [0, 1].map(async (i) => {
            const b = (await buttons.nth(i).locator("[data-hit-area]").boundingBox())!;
            return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: i + 1 };
          }),
        );
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [fingers[0]!] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers });
        await expect.poll(lastHz).toBe(262);
        // Chrome zvedne ten prst, který se tu uvede: pouští hráč 1.
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [fingers[0]!] });
        await expect.poll(lastHz).toBe(880);
        await page.waitForTimeout(300);
        expect(await buzzing()).toBe(true);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect.poll(buzzing).toBe(false);
      }
    });
  });
}
