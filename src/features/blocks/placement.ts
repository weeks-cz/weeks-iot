/**
 * Kam na telefonu položit blok, na který dítě klepne v nabídce.
 *
 * Dřív měl každý blok pevné místo s posunem o pár bodů a po čtyřech se místa
 * opakovala. Kdo si v alarmu nejdřív naklepal všechny bloky, dva z nich
 * neviděl, protože ležely přesně pod jinými.
 *
 * Hledá se volné místo odspoda: nahoře je program, do kterého se bloky
 * přetahují, a ten má zůstat odkrytý. Volající předává plochu BEZ posuvníků:
 * blok pod nimi by prst nechytil.
 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Placed extends Box {
  /** Program, KAM se bloky přetahují. Zakrýt ho je horší než zakrýt blok. */
  program?: boolean;
}

/** Mezera od okraje plochy a mezi bloky, v jednotkách plochy Blockly. */
const EDGE = 16;
const GAP = 8;
const STEP = 12;

const PROGRAM_WEIGHT = 4;

/** Jaký díl menšího z obou obdélníků je zakrytý (0 až 1). */
function covered(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (w <= 0 || h <= 0) return 0;
  const area = (r: Box) => (r.right - r.left) * (r.bottom - r.top);
  return (w * h) / Math.max(1, Math.min(area(a), area(b)));
}

/**
 * Levý horní roh nového bloku. Když se nikam nevejde, vrátí místo, kde
 * z ostatních bloků zakryje nejmíň.
 */
export function freeSpot(
  size: { width: number; height: number },
  view: Box,
  placed: readonly Placed[],
): { x: number; y: number } {
  const lastX = Math.max(view.left + EDGE, view.right - EDGE - size.width);
  const lastY = Math.max(view.top + EDGE, view.bottom - EDGE - size.height);

  let best = { x: view.left + EDGE, y: lastY };
  let bestCost = Infinity;
  for (let y = lastY; y >= view.top + EDGE; y -= STEP) {
    for (let x = view.left + EDGE; x <= lastX; x += STEP) {
      const box = {
        left: x - GAP,
        top: y - GAP,
        right: x + size.width + GAP,
        bottom: y + size.height + GAP,
      };
      let cost = 0;
      for (const other of placed) {
        cost += covered(box, other) * (other.program ? PROGRAM_WEIGHT : 1);
      }
      if (cost === 0) return { x, y };
      if (cost < bestCost) {
        bestCost = cost;
        best = { x, y };
      }
    }
  }
  return best;
}
