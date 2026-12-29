import { describe, expect, it } from "vitest";
import { bzucakProDva } from "@/features/lessons/content";
import { referenceCircuit } from "@/features/lessons/reference-circuit";
import { runProgram } from "../simulate";

/** Puštění tlačítka během běhu (`release`). Obvod: bzučák na pinu 8, tlačítko na pinu 7. */
const circuit = referenceCircuit(bzucakProDva.wiring);
const run = (loop: string, release = true) =>
  runProgram(
    `void setup() { pinMode(8, OUTPUT); pinMode(7, INPUT_PULLUP); } void loop() { ${loop} }`,
    circuit,
    { iterations: 3, inputs: { pressed: new Set(["hrac1"]) }, release },
  );
const lastHz = (r: ReturnType<typeof run>) =>
  Math.max(0, ...r.frames.at(-1)!.buzzers.map((b) => b.frequency));

const HELD = "digitalRead(7) == LOW";

describe("puštění tlačítka během běhu", () => {
  it("bez `release` se nic nemění: stisk drží celý běh", () => {
    const r = run(`if (${HELD}) { tone(8, 500); } else { noTone(8); }`, false);
    expect(lastHz(r)).toBe(500);
    expect(r).not.toHaveProperty("settledAfterRelease");
  });

  it("program bez delay: první průchod se stiskem, další bez něj", () => {
    const r = run(`if (${HELD}) { tone(8, 500); } else { noTone(8); }`);
    expect(r.frames.some((f) => f.buzzers.some((b) => b.frequency === 500))).toBe(true);
    expect(lastHz(r)).toBe(0);
    expect(r.settledAfterRelease).toBe(true);
  });

  it("tón, který nikdo nevypnul, hraje dál", () => {
    expect(lastHz(run(`if (${HELD}) { tone(8, 500); }`))).toBe(500);
  });

  it("program, který čeká na puštění uvnitř loop, se dočká", () => {
    const r = run(`while (${HELD}) { tone(8, 500); delay(50); } noTone(8);`);
    expect(lastHz(r)).toBe(0);
    expect(r.settledAfterRelease).toBe(true);
  });

  it("běh useknutý limitem to přizná", () => {
    expect(run("while (true) { tone(8, 500); delay(50); }").settledAfterRelease).toBe(false);
  });
});
