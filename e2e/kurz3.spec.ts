import { expect, test, type Locator, type Page } from "@playwright/test";
import { COURSE_3_LESSONS } from "../src/features/lessons/content";
import { wiringProgress } from "./wiring";

/**
 * Kurz 3 – celý průchod lekcemi jako dítě, myší i prstem.
 *
 * Zapojuje se jen podle blikajících teček: žádná nápověda ani „Zapoj za mě“.
 * Hotový program se vloží do režimu Kód – skládání z bloků tenhle test
 * NEzkouší (tažení závisí na vnitřnostech Blockly); že bloky dají stejný
 * program, hlídají testy lekcí.
 *
 * Běží na `/nahled` (kurz je skrytý a náhled databázi nepotřebuje) a zahodí
 * každý zápis.
 */

const BUZZER = { x: 24, y: 4.2 };

interface Scenario {
  slug: string;
  /** Kam se součástky položí, v pořadí návodu; v roztečích od levého horního rohu desky (30 dírek na šířku). */
  places: { x: number; y: number }[];
  /** Co má být po „Spustit“ vidět a slyšet. */
  works: (page: Page, press: Press, touch: boolean) => Promise<void>;
}

const SCENARIOS: Scenario[] = [
  {
    slug: "bzucak-pro-dva",
    places: [BUZZER, { x: 7, y: 7 }, { x: 17, y: 7 }],
    works: twoPlayers,
  },
  {
    slug: "laser",
    places: [BUZZER, { x: 12, y: 7 }],
    works: async (page, press) => {
      expect(await buzzing(page)).toBe(false);
      await press.down(tactSwitch(page, 0));
      await expect.poll(() => buzzing(page)).toBe(true);
      // Zvuk sjíždí: zazní vysoko i nízko a po drahách vždycky dolů.
      await expect.poll(async () => Math.min(...(await tones(page)))).toBeLessThan(400);
      expect(Math.max(...(await tones(page)))).toBeGreaterThan(1500);
      await press.up();
      await expect.poll(() => buzzing(page)).toBe(false);
    },
  },
  {
    slug: "starter-zavodu",
    places: [{ x: 14.5, y: 2.6 }, { x: 18.5, y: 2.6 }, { x: 3, y: 11 }, { x: 9, y: 11 }, BUZZER],
    works: async (page) => {
      // Běží samo dokola: tři pípnutí 440 a po nich start 880.
      await expect
        .poll(async () => (await tones(page)).join(" "), { timeout: 15_000 })
        .toMatch(/440 880/);
    },
  },
  {
    slug: "tajna-zona",
    places: [{ x: 24, y: 4.7 }, { x: 14.5, y: 2.6 }, { x: 5, y: 11 }],
    works: async (page, _press, touch) => {
      const slider = page.getByRole("slider", { name: "Otočení" });
      const turn = async (percent: number) => {
        await slider.scrollIntoViewIfNeeded();
        const b = (await slider.boundingBox())!;
        // Střed jezdce jede od půlky palce do půlky palce (16 px).
        const x = b.x + 8 + ((b.width - 16) * percent) / 100;
        await (touch ? page.touchscreen.tap(x, b.y + b.height / 2) : page.mouse.click(x, b.y + b.height / 2));
        // Prst míří na procento přesně jen zhruba.
        await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - percent)).toBeLessThanOrEqual(2);
      };
      const lit = () =>
        page.locator("wokwi-led").last().evaluate((el) => (el as HTMLElement & { value: boolean }).value);
      expect(await lit()).toBe(false); // jezdec začíná uprostřed, kousek pod zónou
      for (const [percent, on] of [[64, true], [75, false], [64, true], [50, false]] as const) {
        await turn(percent);
        await expect.poll(lit).toBe(on);
      }
    },
  },
];

const done = async (page: Page) => (await wiringProgress(page)).done;

async function open(page: Page, slug: string) {
  await page.route("**/*", (route) => {
    const req = route.request();
    if (/supabase\.co|\/rest\/v1\//.test(req.url())) return route.abort();
    return ["GET", "HEAD", "OPTIONS"].includes(req.method()) ? route.continue() : route.abort();
  });
  // Výšky tónů, které stránka poslala do reproduktoru, popořadě.
  await page.addInitScript(() => {
    const sent: number[] = ((window as { tones?: number[] }).tones = []);
    const original = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, start, constant) {
      if (value > 20) sent.push(value);
      return original.call(this, value, start, constant);
    };
  });
  await page.goto(`/nahled/iot-3/${slug}/`);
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

const tones = (page: Page) => page.evaluate(() => (window as { tones?: number[] }).tones ?? []);
const lastHz = async (page: Page) => (await tones(page)).at(-1);
const buzzing = (page: Page) =>
  page
    .locator("wokwi-buzzer")
    .last()
    .evaluate((el) => (el as HTMLElement & { hasSignal: boolean }).hasSignal);
const tactSwitch = (page: Page, i: number) =>
  page
    .locator("[data-comp-id]")
    .filter({ has: page.locator("weeks-tact-switch") })
    .nth(i)
    .locator("[data-hit-area]");

/** Držení tlačítka myší nebo prstem. */
type Press = Awaited<ReturnType<typeof presser>>;
async function presser(page: Page, touch: boolean) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchEnd", touchPoints: { x: number; y: number; id: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const at = async (target: Locator, id = 1) => {
    const b = (await target.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
  };
  return {
    send,
    at,
    down: async (target: Locator) => {
      await target.scrollIntoViewIfNeeded();
      const point = await at(target);
      if (touch) return void (await send("touchStart", [point]));
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
    },
    up: async () => void (touch ? await send("touchEnd", []) : await page.mouse.up()),
  };
}

/** Každý hráč má svůj tón, po puštění je ticho a prsty si nepřekážejí. */
async function twoPlayers(page: Page, press: Press, touch: boolean) {
  for (const [i, hz] of [262, 880].entries()) {
    expect(await buzzing(page)).toBe(false);
    await press.down(tactSwitch(page, i));
    await expect.poll(() => buzzing(page)).toBe(true);
    await expect.poll(() => lastHz(page)).toBe(hz);
    await press.up();
    await expect.poll(() => buzzing(page)).toBe(false);
  }
  if (!touch) return;

  // Dva hráči, dva prsty: kdo pustí, nesmí pustit i toho druhého.
  const fingers = [await press.at(tactSwitch(page, 0), 1), await press.at(tactSwitch(page, 1), 2)];
  await press.send("touchStart", [fingers[0]!]);
  await press.send("touchStart", fingers);
  await expect.poll(() => lastHz(page)).toBe(262);
  // Chrome zvedne ten prst, který se tu uvede: pouští hráč 1.
  await press.send("touchEnd", [fingers[0]!]);
  await expect.poll(() => lastHz(page)).toBe(880);
  await page.waitForTimeout(300);
  expect(await buzzing(page)).toBe(true);
  await press.send("touchEnd", []);
  await expect.poll(() => buzzing(page)).toBe(false);
}

for (const [name, viewport, touch] of [
  ["notebook myší", { width: 1366, height: 768 }, false],
  ["telefon prstem", { width: 390, height: 844 }, true],
  ["tablet prstem", { width: 820, height: 1180 }, true],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });

    for (const { slug, places, works } of SCENARIOS) {
      test(`${slug} jde dojít jen po blikajících tečkách`, async ({ page }) => {
        const tap = (x: number, y: number) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        const centreSurface = () =>
          page.locator("[data-lesson-surface]").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

        await open(page, slug);

        for (const [i, place] of places.entries()) {
          const card = page.locator("button[aria-pressed].border-cta-500");
          await (touch ? card.tap() : card.click());
          await centreSurface();
          const board = (await page.locator("[data-comp-id]").first().boundingBox())!;
          const pitch = board.width / 30;
          await tap(board.x + place.x * pitch, board.y + place.y * pitch);
          await expect.poll(() => done(page)).toBe(i + 1);
        }

        const { total } = await wiringProgress(page);
        for (let step = places.length; step < total; step++) {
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
        await page.locator("textarea").first().fill(COURSE_3_LESSONS.find((l) => l.slug === slug)!.solution);
        await page.getByRole("button", { name: "Spustit", exact: true }).click();
        await expect(page.getByRole("button", { name: /Mám hotovo/ })).toBeVisible({ timeout: 15_000 });

        await works(page, await presser(page, touch), touch);
      });
    }
  });
}
