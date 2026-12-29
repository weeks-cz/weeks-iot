/**
 * O kolik posunout stránku po úspěchu, když je lekce v jednom sloupci.
 *
 * Základ je začátek náhledu pod hlavičkou: svítící LED je to, kvůli čemu to
 * dítě celé dělalo. Na nízkém telefonu ale „Mám hotovo“ zůstalo pod okrajem,
 * proto se stránka posune ještě o kus, dokud je LED vidět.
 */
export interface SuccessRects {
  /** Horní hrana náhledu obvodu. */
  previewTop: number;
  /** Horní hrana nejvyšší LED; null, když v obvodu žádná není. */
  ledTop: number | null;
  /** Spodní hrana tlačítka „Mám hotovo“. */
  buttonBottom: number;
  viewportHeight: number;
}

/** Hlavička (65 px) a kousek vzduchu, stejně jako `scroll-padding-top`. */
const HEADER = 80;
const BOTTOM = 12;

export function successScroll(r: SuccessRects): number {
  const toPreview = r.previewTop - HEADER;
  const missing = r.buttonBottom - toPreview + BOTTOM - r.viewportHeight;
  if (missing <= 0) return toPreview;
  const room = r.ledTop === null ? Infinity : r.ledTop - toPreview - HEADER;
  return toPreview + Math.max(0, Math.min(missing, room));
}
