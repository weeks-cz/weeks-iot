import { describe, expect, it } from "vitest";
import { freeSpot, type Placed } from "../placement";

/** Plocha programu na 390px telefonu v jednotkách Blockly (měřítko 0,7). */
const VIEW = { left: 0, top: 0, right: 511, bottom: 686 };
const PROGRAM: Placed = { left: 24, top: 24, right: 250, bottom: 190, program: true };

const overlap = (a: Placed, b: Placed) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function layOut(sizes: { width: number; height: number }[]): Placed[] {
  const placed: Placed[] = [PROGRAM];
  for (const size of sizes) {
    const { x, y } = freeSpot(size, VIEW, placed);
    placed.push({ left: x, top: y, right: x + size.width, bottom: y + size.height });
  }
  return placed;
}

describe("freeSpot", () => {
  it("první blok položí dolů a celý dovnitř plochy", () => {
    const { x, y } = freeSpot({ width: 290, height: 60 }, VIEW, [PROGRAM]);
    expect(x).toBe(16);
    expect(y + 60).toBeLessThanOrEqual(VIEW.bottom);
    expect(y).toBeGreaterThan(PROGRAM.bottom);
  });

  it("bloky, které se vejdou, se nepřekrývají mezi sebou ani s programem", () => {
    const placed = layOut(Array.from({ length: 6 }, () => ({ width: 290, height: 56 })));
    for (const [i, a] of placed.entries()) {
      for (const b of placed.slice(i + 1)) expect(overlap(a, b)).toBe(false);
    }
  });

  it("vysoký blok zůstane celý v ploše", () => {
    const { y } = freeSpot({ width: 300, height: 200 }, VIEW, [PROGRAM]);
    expect(y + 200).toBeLessThanOrEqual(VIEW.bottom);
  });

  it("plná plocha: žádné dva bloky neskončí přesně na sobě", () => {
    const placed = layOut(Array.from({ length: 16 }, () => ({ width: 290, height: 56 }))).slice(1);
    expect(new Set(placed.map((p) => `${p.left}/${p.top}`)).size).toBe(placed.length);
  });

  it("blok širší než plocha začíná u levého okraje", () => {
    expect(freeSpot({ width: 900, height: 56 }, VIEW, []).x).toBe(16);
  });
});
