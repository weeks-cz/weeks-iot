import { expect, type Page } from "@playwright/test";

/*
 * Společný průchod zapojením pro testy v prohlížeči.
 *
 * Tlačítka nápovědy a průvodce po posledním klepnutí zmizí. Smyčka „dokud tam
 * tlačítko je, klepni“ pak na zatíženém počítači klepala do prázdna až do
 * vypršení testu, proto se tu čeká na výsledek každého klepnutí.
 */

/** Hotové kroky zapojení a jejich počet. */
export async function wiringProgress(page: Page): Promise<{ done: number; total: number }> {
  const label = await page
    .locator('[role=progressbar][aria-label^="Zapojeno"]')
    .getAttribute("aria-label");
  const [, done, total] = label!.match(/(\d+) z (\d+)/)!;
  return { done: Number(done), total: Number(total) };
}

/** Odkryje všechny nápovědy, takže se objeví „Zapoj…“ nebo „Ukázat řešení“. */
export async function revealHints(page: Page) {
  const hint = page.getByRole("button", { name: /Nevím si rady|Poradit víc/ });
  while (await hint.count()) {
    await hint
      .first()
      .click({ timeout: 3_000 })
      .catch(async (error) => {
        if (await hint.count()) throw error;
      });
  }
}

/** Nechá průvodce zapojit zbývající kroky, případně jich pár vynechá. */
export async function finishWiring(page: Page, leave = 0) {
  const assist = page.getByRole("button", { name: "Zapoj tenhle krok za mě" });
  for (;;) {
    const { done, total } = await wiringProgress(page);
    if (done >= total - leave) return;
    await assist.first().click();
    await expect.poll(async () => (await wiringProgress(page)).done).toBeGreaterThan(done);
  }
}
