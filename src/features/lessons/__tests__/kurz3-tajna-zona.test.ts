import { describe, expect, it } from "vitest";
import {
  analogRead,
  blocksToArduino,
  compare,
  digitalWrite,
  ifElse,
  ifOnly,
  num,
  pinMode,
  program,
} from "@/features/blocks/program";
import { runProgram } from "@/features/circuit/simulate";
import { tajnaZona } from "../content";
import { referenceCircuit } from "../reference-circuit";
import { runLessonChecks } from "../run-check";

/* Tajná zóna (kurz 3, lekce 4): co rady slibují, projde; typické chyby
   skončí u toho bodu, který o nich mluví. */

const IN = "V zóně LED svítí";
const ABOVE = "Nad zónou LED zhasne";
const BELOW = "Pod zónou LED zhasne";
const circuit = referenceCircuit(tajnaZona.wiring);
const setup = tajnaZona.starterCode.slice(0, tajnaZona.starterCode.indexOf("void loop"));
const code = (body: string) => `${setup}void loop() { int hodnota = analogRead(knoflik); ${body} }`;
const ON = "digitalWrite(led, HIGH);";
const OFF = "digitalWrite(led, LOW);";

function failed(source: string, on = circuit): string[] {
  const result = runLessonChecks(tajnaZona, on, source);
  expect(result.error).toBeNull();
  return result.outcomes.filter((o) => !o.passed).map((o) => o.label);
}

describe("tajná zóna", () => {
  it("program složený z nápověd v kódu projde", () => {
    const [outer, inner, otherwise] = tajnaZona.codeHints.map((h) => h.slice(h.indexOf(": ") + 2)) as string[];
    expect(failed(code(`${outer!.replace("…", inner!)} ${otherwise}`))).toEqual([]);
  });

  it("zkratka s && z nápovědy a užší zóna 640 až 660", () => {
    const both = tajnaZona.codeHints.find((h) => h.includes("&&"))!.match(/if \(.*?\)/)![0];
    expect(failed(code(`${both} { ${ON} } else { ${OFF} }`))).toEqual([]);
    expect(failed(tajnaZona.solution.replace("600", "640").replace("700", "660"))).toEqual([]);
  });

  it("jiná stavba, která funguje: obrácené pořadí, zhasnutí předem, blikání v zóně", () => {
    expect(failed(code(`if (hodnota < 700) { if (hodnota > 600) { ${ON} } else { ${OFF} } } else { ${OFF} }`))).toEqual([]);
    expect(failed(code(`${OFF} if (hodnota > 600) { if (hodnota < 700) { ${ON} delay(100); } }`))).toEqual([]);
    const blink = `${ON} delay(200); ${OFF} delay(200);`;
    expect(failed(tajnaZona.solution.replace(ON, blink))).toEqual([]);
  });

  it("zapomenuté „jinak“ se pozná a ukáže na správnou otázku", () => {
    expect(failed(code(`if (hodnota > 600) { if (hodnota < 700) { ${ON} } } else { ${OFF} }`))).toEqual([ABOVE]);
    expect(failed(code(`if (hodnota > 600) { if (hodnota < 700) { ${ON} } else { ${OFF} } }`))).toEqual([BELOW]);
    expect(failed(code(`if (hodnota > 600 && hodnota < 700) { ${ON} }`))).toEqual([ABOVE, BELOW]);
  });

  it("jen jedna hranice, dvě samostatné podmínky a „nebo“ místo „a“", () => {
    expect(failed(code(`if (hodnota > 600) { ${ON} } else { ${OFF} }`))).toEqual([ABOVE]);
    expect(failed(code(`if (hodnota < 700) { ${ON} } else { ${OFF} }`))).toEqual([BELOW]);
    expect(
      failed(code(`if (hodnota > 600) { ${ON} } else { ${OFF} } if (hodnota < 700) { ${ON} } else { ${OFF} }`)),
    ).toEqual([BELOW]);
    expect(failed(code(`if (hodnota > 600 || hodnota < 700) { ${ON} }`))).toEqual([ABOVE, BELOW]);
  });

  it("prohozená znaménka nerozsvítí nic, blikání bez knoflíku neprojde", () => {
    expect(failed(code(`if (hodnota < 600) { if (hodnota > 700) { ${ON} } else { ${OFF} } } else { ${OFF} }`))).toEqual([IN]);
    expect(failed(code(`${ON} delay(200); ${OFF} delay(200);`))).toEqual([ABOVE, BELOW]);
  });

  it("knoflík bez napájení: LED v zóně nesvítí", () => {
    const five = circuit.wires.find((w) => [w.from, w.to].some((e) => JSON.stringify(e).includes("5V")))!;
    const cut = { ...circuit, wires: circuit.wires.filter((w) => w !== five) };
    expect(failed(tajnaZona.solution, cut)).toEqual([IN]);
  });

  it("v blocích: vnitřní podmínka bez „jinak“", () => {
    const { code: generated } = blocksToArduino(
      program({
        setup: [pinMode(10, "OUTPUT")],
        loop: [
          ifElse(
            compare(analogRead("A0"), ">", num(600)),
            [ifOnly(compare(analogRead("A0"), "<", num(700)), [digitalWrite(10, "HIGH")])],
            [digitalWrite(10, "LOW")],
          ),
        ],
      }),
    );
    expect(failed(generated)).toEqual([ABOVE]);
  });
});

describe("otočení knoflíku během běhu (`turnTo`)", () => {
  const run = (body: string) =>
    runProgram(code(body), circuit, {
      iterations: 4,
      inputs: { analog: new Map([["knoflik", 650]]) },
      turnTo: new Map([["knoflik", 100]]),
    });
  const lit = (frames?: { leds: { brightness: number }[] }[]) => frames?.map((f) => f.leds[0]!.brightness > 0);

  it("program přečte nejdřív starou, pak novou hodnotu", () => {
    const r = run(`if (hodnota > 600) { ${ON} } else { ${OFF} }`);
    expect(lit(r.frames)).toEqual([false, true, false]);
    expect(lit(r.settledFrames)).toEqual([false]);
  });

  it("dlouhá pauza: hodnota se změní uprostřed průchodu", () => {
    const r = run(`if (hodnota > 600) { ${ON} } else { ${OFF} } delay(5000);`);
    expect(r.settledAfterRelease).toBe(true);
    expect(lit(r.settledFrames)).toEqual([false]);
  });

  it("běh useknutý limitem to přizná", () => {
    const r = run("while (true) { delay(50); }");
    expect(r.settledAfterRelease).toBe(false);
    expect(r.settledFrames).toEqual([]);
  });
});
