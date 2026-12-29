import { describe, expect, it } from "vitest";
import {
  blocksToArduino,
  compare,
  digitalRead,
  ifElse,
  level,
  loopValue,
  noTone,
  pinMode,
  program,
  repeat,
  tone,
  toneValue,
  wait,
  type BlockState,
} from "@/features/blocks/program";
import { laser, starterZavodu } from "../content";
import { referenceCircuit } from "../reference-circuit";
import { runLessonChecks } from "../run-check";
import type { Lesson } from "../types";

/* Laser a Startér závodu (kurz 3, lekce 2 a 3): co rady slibují, projde;
   typické chyby skončí u toho bodu, který o nich mluví. */

function failed(lesson: Lesson, source: string): string[] {
  const result = runLessonChecks(lesson, referenceCircuit(lesson.wiring), source);
  expect(result.error).toBeNull();
  return result.outcomes.filter((o) => !o.passed).map((o) => o.label);
}

const setupOf = (lesson: Lesson) =>
  lesson.starterCode.slice(0, lesson.starterCode.indexOf("void loop"));

describe("laser", () => {
  const RUN = "Držíš spoušť: ozve se zvuk";
  const SLIDE = "Výška tónu jede plynule";
  const SILENT = "Spoušť nikdo nedrží: ticho";
  const RELEASE = "Po puštění zase ticho";
  const code = (sweep: string, otherwise = "noTone(bzucak);") =>
    `${setupOf(laser)}void loop() { if (digitalRead(spoust) == LOW) { ${sweep} } else { ${otherwise} } }`;
  const down = (from: number, to: number, ms: number, step = "vyska--") =>
    `for (int vyska = ${from}; vyska >= ${to}; ${step}) { tone(bzucak, vyska); delay(${ms}); }`;

  it("program složený z nápověd v kódu projde", () => {
    const [first, loop, body] = laser.codeHints as [string, string, string];
    const inner = loop.split("smyčka dolů: ")[1]!.replace("…", body.split("pauza: ")[1]!);
    expect(failed(laser, `${setupOf(laser)}void loop() { ${first.split("otázkou: ")[1]!.replace("…", inner)} }`)).toEqual([]);
  });

  it("varianty z nápověd: od 1000, pauza 2 ms, start rakety", () => {
    expect(failed(laser, code(down(1000, 200, 1)))).toEqual([]);
    expect(failed(laser, code(down(2000, 200, 2)))).toEqual([]);
    const rocket = laser.codeHints.at(-1)!.split("pozpátku: ")[1]!;
    expect(failed(laser, code(`${rocket} { tone(bzucak, vyska); delay(1); }`))).toEqual([]);
  });

  it("vlastní řešení, která fungují: větší krok, dlouhý výstřel, čekání na puštění", () => {
    expect(failed(laser, code(down(3000, 100, 20, "vyska -= 50")))).toEqual([]);
    /* 72 vteřin je víc než limit běhu – puštění se neprojeví, křížek nesmí být. */
    expect(failed(laser, code(down(2000, 200, 40)))).toEqual([]);
    expect(
      failed(
        laser,
        `${setupOf(laser)}void loop() { while (digitalRead(spoust) == LOW) { ${down(2000, 200, 1)} } noTone(bzucak); }`,
      ),
    ).toEqual([]);
  });

  it("jeden pevný tón, chybějící čekání a moc dlouhé čekání: nejede plynule", () => {
    expect(failed(laser, code("tone(bzucak, 1000); delay(200);"))).toEqual([SLIDE]);
    expect(failed(laser, code("for (int vyska = 2000; vyska >= 200; vyska--) { tone(bzucak, vyska); }"))).toEqual([SLIDE]);
    expect(failed(laser, code(down(2000, 200, 1000)))).toEqual([SLIDE]);
  });

  it("bez ztišení po puštění a bez podmínky", () => {
    expect(failed(laser, code(down(2000, 200, 1), ""))).toEqual([RELEASE]);
    expect(failed(laser, `${setupOf(laser)}void loop() { ${down(2000, 200, 1)} }`)).toEqual([SILENT, RELEASE]);
  });

  it("v blocích: opakování od 2000 do 200 „nahoru“ neproběhne ani jednou", () => {
    const sweep: BlockState = repeat(2000, 200, [toneValue(8, loopValue()), wait(1)]);
    sweep.fields = { ...sweep.fields, DIR: "UP" };
    const { code: generated } = blocksToArduino(
      program({
        setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP")],
        loop: [ifElse(compare(digitalRead(7), "==", level("LOW")), [sweep], [noTone(8)])],
      }),
    );
    expect(failed(laser, generated)).toEqual([RUN, SLIDE]);
  });

  it("v blocích: pevný tón místo hodnoty z opakování", () => {
    const { code: generated } = blocksToArduino(
      program({
        setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP")],
        loop: [
          ifElse(
            compare(digitalRead(7), "==", level("LOW")),
            [repeat(2000, 200, [tone(8, 440), wait(1)])],
            [noTone(8)],
          ),
        ],
      }),
    );
    expect(failed(laser, generated)).toEqual([SLIDE]);
  });
});

describe("startér závodu", () => {
  const THREE = "Červená blikne přesně třikrát";
  const BEEP = "Bzučák pípne s každou červenou";
  const GO = "Pak naskočí zelená s vyšším tónem";
  const REST = "Před dalším startem je tma a ticho";
  const solution = starterZavodu.solution;
  const swap = (a: string, b: string) => {
    expect(solution).toContain(a);
    return failed(starterZavodu, solution.replace(a, b));
  };

  it("program složený z nápověd v kódu projde", () => {
    const [loop, on, off, go, end] = starterZavodu.codeHints.map((h) => h.slice(h.indexOf(": ") + 2)) as string[];
    expect(
      failed(starterZavodu, `${setupOf(starterZavodu)}void loop() { ${loop!.replace("…", `${on} ${off}`)} ${go} ${end} }`),
    ).toEqual([]);
  });

  it("rychlejší tempo z nápovědy a jiné tóny", () => {
    expect(failed(starterZavodu, solution.replaceAll("delay(500)", "delay(200)"))).toEqual([]);
    expect(failed(starterZavodu, solution.replace("440", "300").replace("880", "1500"))).toEqual([]);
  });

  it("jiná stavba, která funguje: počítání od nuly, tón před světlem, klid na začátku", () => {
    expect(swap("int i = 1; i <= 3", "int i = 0; i < 3")).toEqual([]);
    expect(
      swap("digitalWrite(cervena, HIGH);\n    tone(bzucak, 440);", "tone(bzucak, 440);\n    digitalWrite(cervena, HIGH);"),
    ).toEqual([]);
    expect(
      failed(starterZavodu, solution.replace("  delay(2000);\n", "").replace("void loop() {", "void loop() {\n  delay(2000);")),
    ).toEqual([]);
  });

  it("o jedno kolo víc nebo míň", () => {
    expect(swap("int i = 1", "int i = 0")).toEqual([THREE]);
    expect(swap("i <= 3", "i < 3")).toEqual([THREE]);
  });

  it("červená bez pauzy po zhasnutí splyne", () => {
    expect(swap("noTone(bzucak);\n    delay(500);", "noTone(bzucak);")).toContain(THREE);
  });

  it("zapomenuté ztišení v opakování", () => {
    expect(swap("noTone(bzucak);\n    delay(500);", "delay(500);")).toEqual([BEEP]);
  });

  it("start uvnitř opakování: zelená naskočí po první červené", () => {
    const inside = solution
      .replace("  }\n\n  digitalWrite(zelena, HIGH);", "\n  digitalWrite(zelena, HIGH);")
      .replace("  delay(2000);\n}", "  delay(2000);\n}\n}");
    expect(failed(starterZavodu, inside)).toContain(THREE);
  });

  it("zelená se stejným tónem a zelená, která nezhasne", () => {
    expect(swap("880", "440")).toEqual([GO]);
    expect(swap("  digitalWrite(zelena, LOW);\n", "")).toContain(REST);
  });
});
