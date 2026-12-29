import { describe, expect, it } from "vitest";
import { lessonBySlug } from "../content";
import { referenceCircuit } from "../reference-circuit";
import { runLessonChecks } from "../run-check";

/**
 * Nápověda, která dítěti radí „zkus jiný rozsah“, nesmí poslat program
 * do slepé uličky: navržený rozsah musí kontrolami projít. Dřív theremin
 * radil 100 až 4000 a kontrola „napůl“ ho odmítla.
 */
describe("theremin: rozsahy z nápověd projdou kontrolami", () => {
  const lesson = lessonBySlug("theremin")!;
  const hints = [...lesson.codeHints, ...lesson.blocks.hints];
  const ranges = hints.flatMap((h) =>
    [...h.matchAll(/(\d+)\s+až\s+(\d+)/g)]
      .map((m) => [Number(m[1]), Number(m[2])] as const)
      // Rozsah knoflíku (0 až 1023) není rozsah tónu.
      .filter(([a, b]) => !(a === 0 && b === 1023)),
  );

  it("nápovědy nějaký rozsah tónu navrhují", () => {
    expect(ranges.length).toBeGreaterThan(0);
  });

  it.each(ranges)("map(…, %i, %i) projde", (low, high) => {
    const code = lesson.solution.replace(/map\(([^,]+),\s*0,\s*1023,\s*\d+,\s*\d+\)/, `map($1, 0, 1023, ${low}, ${high})`);
    expect(code).toContain(`${low}, ${high})`);
    const result = runLessonChecks(lesson, referenceCircuit(lesson.wiring), code);
    expect(result.outcomes.filter((o) => !o.passed).map((o) => o.label)).toEqual([]);
  });

  it("i rozsah, který dítě zkusí samo (200 až 3000), projde", () => {
    const code = lesson.solution.replace(/map\(([^,]+),\s*0,\s*1023,\s*\d+,\s*\d+\)/, "map($1, 0, 1023, 200, 3000)");
    const result = runLessonChecks(lesson, referenceCircuit(lesson.wiring), code);
    expect(result.passed).toBe(true);
  });
});

describe("stmívač: rada prohodit 0 a 255", () => {
  const lesson = lessonBySlug("stmivac")!;

  it("prohozený rozsah kontrolou projít nemůže – lekce chce opak", () => {
    const code = lesson.solution.replace(/0,\s*1023,\s*0,\s*255\)/, "0, 1023, 255, 0)");
    expect(code).toContain("255, 0)");
    expect(runLessonChecks(lesson, referenceCircuit(lesson.wiring), code).passed).toBe(false);
  });

  it("proto nápověda radí zkusit to až po splnění a vrátit zpátky", () => {
    const swap = [...lesson.codeHints, ...lesson.blocks.hints].filter((h) => /prohodit/.test(h));
    expect(swap.length).toBeGreaterThan(0);
    for (const h of swap) {
      expect(h).toMatch(/Až ti to projde/);
      expect(h).toMatch(/vrať/);
    }
  });
});
