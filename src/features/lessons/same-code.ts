/**
 * Je to tentýž kód?
 *
 * Výchozí kód lekcí míval v komentářích dlouhé pomlčky, teď má krátké. Kód
 * uložený před tou změnou dítě neupravilo, takže se na délku pomlčky nehledí.
 */
export function sameCode(a: string, b: string): boolean {
  return shortDashes(a) === shortDashes(b);
}

function shortDashes(code: string): string {
  return code.replace(/\u2014/g, "–");
}
