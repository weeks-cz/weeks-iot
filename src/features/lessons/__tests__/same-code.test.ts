import { describe, expect, it } from "vitest";
import { lesson1 } from "../content";
import { draftStep } from "../draft-step";
import { sameCode } from "../same-code";
import { lessonSeedCircuit } from "../seed-circuit";

/** Výchozí kód lekce 1 tak, jak ho prohlížeč uložil před výměnou pomlček. */
const saved = lesson1.starterCode.replaceAll("–", "\u2014");

describe("sameCode", () => {
  it("starý výchozí kód s dlouhou pomlčkou není úprava", () => {
    expect(saved).not.toBe(lesson1.starterCode);
    expect(sameCode(saved, lesson1.starterCode)).toBe(true);
    expect(draftStep(lesson1, { code: saved, circuit: lessonSeedCircuit(lesson1) })).toBe("brief");
  });

  it("jakákoli jiná změna úprava je", () => {
    expect(sameCode(`${saved}\ndelay(1);`, lesson1.starterCode)).toBe(false);
    expect(sameCode("a - b", "a – b")).toBe(false);
  });
});
