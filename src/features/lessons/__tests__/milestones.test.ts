import { describe, expect, it } from "vitest";
import { applyStep } from "../apply-step";
import { lesson1 } from "../content/01-rozsvit-ledku";
import { circuitMilestones, isLessonAction } from "../milestones";
import { lessonSeedCircuit } from "../seed-circuit";
import { currentStep, wiringSteps } from "../wiring-steps";

describe("milníky lekce", () => {
  const seed = lessonSeedCircuit(lesson1);

  it("netknutá lekce nemá žádný", () => {
    expect(circuitMilestones(seed, seed, lesson1.wiring)).toEqual([]);
  });

  it("přibývají v pořadí, jak dítě zapojuje", () => {
    let circuit = seed;
    const seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      const step = currentStep(wiringSteps(circuit, lesson1.wiring));
      if (!step) break;
      circuit = applyStep(circuit, step);
      for (const m of circuitMilestones(seed, circuit, lesson1.wiring)) {
        if (!seen.includes(m)) seen.push(m);
      }
    }
    expect(seen).toEqual(["part_placed", "wire_first", "wiring_done"]);
  });
});

describe("první skutečná akce", () => {
  const inButton = { closest: () => ({}) };
  it("klepnutí člověka na tlačítko ano, skript a text ne", () => {
    expect(isLessonAction(inButton, true)).toBe(true);
    expect(isLessonAction(inButton, false)).toBe(false);
    expect(isLessonAction({ closest: () => null }, true)).toBe(false);
    expect(isLessonAction(null, true)).toBe(false);
  });

  it("odkaz pryč z lekce není začátek práce", () => {
    const link = {
      closest: (selector: string) => (selector.split(", ").includes("a") ? {} : null),
    };
    expect(isLessonAction(link, true)).toBe(false);
  });
});
