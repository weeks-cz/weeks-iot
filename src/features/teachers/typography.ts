const NBSP = "\u00a0";
/** Neviditelný znak, který zakáže zalomení. */
const WORD_JOINER = "\u2060";

/**
 * Nezlomitelné mezery a rozsahy podle české typografie.
 *
 * Číslo drží s tím, co po něm následuje („45 minut“, „+420 732“), a
 * jednopísmenná předložka nebo spojka s dalším slovem. Rozsah „20–30“ se
 * nezlomí za pomlčkou. Texty se tak píšou
 * s obyčejnou mezerou a nikdo na ni nemusí myslet.
 */
export function nbsp(text: string): string {
  return text
    .replace(/(\d)–(?=\d)/g, `$1–${WORD_JOINER}`)
    .replace(/(pinu?|úkolu?|Úkoly|lekc[ei]) (?=\d)/g, `$1${NBSP}`)
    .replace(/(\d) (?=\S)/g, `$1${NBSP}`)
    .replace(/(^|[\s(„])([aikosuvzAIKOSUVZ]) (?=\S)/g, `$1$2${NBSP}`);
}
