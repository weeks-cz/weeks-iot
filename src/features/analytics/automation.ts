/**
 * Poznání automatu, který se k tomu sám hlásí.
 *
 * V prosinci 2026 tvořili roboti víc než polovinu „začátků“ lekce 1: otevřeli
 * stránku, spustili skripty a šli na další lekci. Kdo se jako robot označí
 * (nebo běží pod ovladačem prohlížeče, jako naše vlastní testy), se neměří.
 *
 * Nestačí to: část robotů se tváří jako běžný prohlížeč. Proto se začátek
 * lekce navíc měří první skutečnou akcí (`lesson_engaged`), ne otevřením.
 *
 * User agent se jen přečte v prohlížeči. Nikam se neposílá.
 */
const DECLARED_BOT =
  /bot\b|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|preview|monitor|uptime/i;

export function isAutomated(
  nav: { userAgent?: string; webdriver?: boolean } | null | undefined,
): boolean {
  if (!nav) return false;
  /* Cubot je značka telefonů, ne robot. */
  const ua = (nav.userAgent ?? "").replace(/cubot/gi, "");
  return nav.webdriver === true || DECLARED_BOT.test(ua);
}
