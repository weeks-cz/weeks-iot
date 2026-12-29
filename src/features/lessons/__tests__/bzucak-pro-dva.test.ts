import { describe, expect, it } from "vitest";
import type { Circuit } from "@/features/circuit/types";
import {
  blocksToArduino,
  compare,
  digitalRead,
  ifElse,
  level,
  noTone,
  pinMode,
  program,
  tone,
} from "@/features/blocks/program";
import { bzucakProDva as lesson } from "../content";
import { referenceCircuit } from "../reference-circuit";
import { runLessonChecks } from "../run-check";
import { lessonSeedCircuit } from "../seed-circuit";
import { wiringSteps } from "../wiring-steps";

/* Bzučák pro dva (kurz 3, lekce 1). Dvě věci: kontroly poznají otázku
   v „jinak“ od dvou otázek pod sebou, a rady lekce kontrolou opravdu
   projdou. Theremin (kurz 2) kdysi radil rozsah, který neprošel. */

const circuit = referenceCircuit(lesson.wiring);
const HRAC_1 = "Drží hráč 1: hluboký tón";
const HRAC_2 = "Drží hráč 2: vysoký tón";

function failed(source: string, on: Circuit = circuit): string[] {
  const result = runLessonChecks(lesson, on, source);
  expect(result.error).toBeNull();
  return result.outcomes.filter((o) => !o.passed).map((o) => o.label);
}

const code = (loop: string) => `
void setup() { pinMode(8, OUTPUT); pinMode(7, INPUT_PULLUP); pinMode(4, INPUT_PULLUP); }
void loop() { ${loop} }`;

const chain = (first: [number, number], second: [number, number]) =>
  code(`if (digitalRead(${first[0]}) == LOW) { tone(8, ${first[1]}); }
        else if (digitalRead(${second[0]}) == LOW) { tone(8, ${second[1]}); }
        else { noTone(8); }`);

describe("co má projít", () => {
  it("krajní tóny z nápovědy: hráč 1 nejvýš 500, hráč 2 aspoň 600", () => {
    expect(lesson.codeHints.at(-1)).toMatch(/nejvýš 500\u00a0Hz.*aspoň 600\u00a0Hz/);
    expect(lesson.blocks.hints.at(-1)).toBe(lesson.codeHints.at(-1));
    expect(failed(chain([7, 500], [4, 600]))).toEqual([]);
    expect(failed(chain([7, 31], [4, 5000]))).toEqual([]);
  });

  it("obrácené pořadí otázek", () => {
    expect(failed(chain([4, 880], [7, 262]))).toEqual([]);
  });

  it("program složený přesně podle nápověd v kódu", () => {
    const [first, low, second, last] = lesson.codeHints as [string, string, string, string];
    const inBraces = first.replace("Začni hráčem 1: ", "").replace("…", low.split(": ")[1]!);
    const elseIf = second.replace("Pokračuj druhou otázkou: ", "");
    const silent = /else \{ noTone\(bzucak\); \}/.exec(last)![0];
    const setup = lesson.starterCode.slice(0, lesson.starterCode.indexOf("void loop"));
    expect(failed(`${setup}void loop() { ${inBraces} ${elseIf} ${silent} }`)).toEqual([]);
  });
});

describe("co projít nemá", () => {
  it("dvě samostatná „když … jinak“ pod sebou: hráč 1 zmlkne", () => {
    const { code: generated } = blocksToArduino(
      program({
        setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP"), pinMode(4, "INPUT_PULLUP")],
        loop: [
          ifElse(compare(digitalRead(7), "==", level("LOW")), [tone(8, 262)], [noTone(8)]),
          ifElse(compare(digitalRead(4), "==", level("LOW")), [tone(8, 880)], [noTone(8)]),
        ],
      }),
    );
    expect(failed(generated)).toEqual([HRAC_1]);
  });

  it("stejný tón pro oba", () => {
    expect(failed(chain([7, 262], [4, 262]))).toEqual([HRAC_2]);
  });

  it("prohozené tóny", () => {
    expect(failed(chain([7, 880], [4, 262]))).toEqual([HRAC_1, HRAC_2]);
  });

  it("dotaz na HIGH místo LOW", () => {
    expect(failed(lesson.solution.replaceAll("== LOW", "== HIGH"))).toContain("Nikdo nedrží: ticho");
  });

  it("nezapojené tlačítko hráče 2", () => {
    const cut = {
      ...circuit,
      wires: circuit.wires.filter((w) => w.from.compId !== "hrac2" && w.to.compId !== "hrac2"),
    };
    expect(failed(lesson.solution, cut)).toEqual([HRAC_2]);
  });
});

describe("chybějící ztišení", () => {
  const PUSTENI = "Po puštění zase ticho";

  it("kód bez noTone neprojde, a to jen kvůli puštění", () => {
    expect(failed(lesson.solution.replace("noTone(bzucak);", ""))).toEqual([PUSTENI]);
  });

  it("bloky s prázdným posledním „jinak“ taky ne", () => {
    const { code: generated } = blocksToArduino(
      program({
        setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP"), pinMode(4, "INPUT_PULLUP")],
        loop: [
          ifElse(
            compare(digitalRead(7), "==", level("LOW")),
            [tone(8, 262)],
            [ifElse(compare(digitalRead(4), "==", level("LOW")), [tone(8, 880)], [])],
          ),
        ],
      }),
    );
    expect(failed(generated)).toEqual([PUSTENI]);
  });

  it("ztišení na začátku loop místo v „jinak“ funguje, takže projde", () => {
    expect(
      failed(code(`noTone(8); if (digitalRead(7) == LOW) { tone(8, 262); }
        else if (digitalRead(4) == LOW) { tone(8, 880); } delay(20);`)),
    ).toEqual([]);
  });
});

describe("návod", () => {
  it("každé tlačítko se pokládá pod svým jménem", () => {
    const place = wiringSteps(lessonSeedCircuit(lesson), lesson.wiring)
      .filter((s) => s.kind === "place")
      .map((s) => s.instruction);
    expect(place).toEqual([
      "Polož na desku: bzučák",
      "Polož na desku: tlačítko hráče 1",
      "Polož na desku: tlačítko hráče 2",
    ]);
  });
});
