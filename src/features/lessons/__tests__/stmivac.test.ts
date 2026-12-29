import { describe, expect, it } from "vitest";
import { runProgram } from "@/features/circuit/simulate";
import type { Circuit } from "@/features/circuit/types";
import { stmivac } from "../content";
import { referenceCircuit } from "../reference-circuit";
import { runLessonChecks } from "../run-check";

/* Stmívač (kurz 2, lekce 1): kontroly mají poznat přepočet, ne jen
   „LED svítí“. A potenciometr se poprvé používá v lekci, takže se tu
   ověřuje i jeho chování v simulaci. */

const circuit = referenceCircuit(stmivac.wiring);

function failed(source: string, on: Circuit = circuit): string[] {
  return runLessonChecks(stmivac, on, source)
    .outcomes.filter((o) => !o.passed)
    .map((o) => o.label);
}

const program = (loop: string) => `
int led = 9;
void setup() { pinMode(led, OUTPUT); }
void loop() {
${loop}
}`;

describe("stmívač: kontroly měří přepočet", () => {
  it("vzorové řešení projde", () => {
    expect(failed(stmivac.solution)).toEqual([]);
  });

  it("dělení čtyřmi je taky přepočet a projde", () => {
    expect(failed(program("  analogWrite(led, analogRead(A0) / 4);\n  delay(100);"))).toEqual([]);
  });

  it("hodnota z knoflíku bez přepočtu neprojde bodem „napůl“", () => {
    /* 512 se do 255 nevejde – LED svítí naplno už od čtvrtiny otočení. */
    expect(failed(program("  analogWrite(led, analogRead(A0));\n  delay(100);"))).toContain(
      "Knoflík napůl: LED svítí napůl",
    );
  });

  it("vypínač s hranicí neprojde bodem „napůl“", () => {
    const threshold = program(`  if (analogRead(A0) > 300) {
    digitalWrite(led, HIGH);
  } else {
    digitalWrite(led, LOW);
  }`);
    expect(failed(threshold)).toEqual(["Knoflík napůl: LED svítí napůl"]);
  });

  it("LED svítící pořád naplno neprojde bodem „na nule“", () => {
    expect(failed(program("  analogWrite(led, 255);"))).toContain("Knoflík na nule: LED nesvítí");
  });

  it("obrácený přepočet (zhasíná otáčením) neprojde", () => {
    const reversed = program("  analogWrite(led, map(analogRead(A0), 0, 1023, 255, 0));");
    expect(failed(reversed)).toEqual(
      expect.arrayContaining(["Knoflík na nule: LED nesvítí", "Knoflík naplno: LED svítí naplno"]),
    );
  });
});

describe("potenciometr v simulaci", () => {
  const knob = "knoflik";

  function brightnessAt(value: number, on: Circuit = circuit): number {
    const run = runProgram(stmivac.solution, on, {
      iterations: 2,
      inputs: { analog: new Map([[knob, value]]) },
    });
    return Math.max(0, ...run.frames.flatMap((f) => f.leds.map((l) => l.brightness)));
  }

  /** Obvod bez drátu na daný pin knoflíku. */
  function without(pin: string): Circuit {
    return {
      comps: circuit.comps,
      wires: circuit.wires.filter(
        (w) =>
          !(w.from.compId === knob && w.from.pinName === pin) &&
          !(w.to.compId === knob && w.to.pinName === pin),
      ),
    };
  }

  it("zapojený podle popisků (VCC na 5V, GND na zem) čte otočení", () => {
    expect(brightnessAt(0)).toBe(0);
    expect(brightnessAt(512)).toBe(127);
    expect(brightnessAt(1023)).toBe(255);
  });

  it("bez napájení nečte nic, jezdec nepomůže", () => {
    expect(brightnessAt(1023, without("terminal-b"))).toBe(0);
  });

  it("bez země nečte nic", () => {
    expect(brightnessAt(1023, without("terminal-a"))).toBe(0);
  });

  it("obráceně zapojený (VCC na nožičce GND) nečte nic a kontrola zapojení to řekne", () => {
    const swap = (pin: string) =>
      pin === "terminal-a" ? "terminal-b" : pin === "terminal-b" ? "terminal-a" : pin;
    const reversed: Circuit = {
      comps: circuit.comps,
      wires: circuit.wires.map((w) => ({
        ...w,
        from: w.from.compId === knob ? { ...w.from, pinName: swap(w.from.pinName) } : w.from,
        to: w.to.compId === knob ? { ...w.to, pinName: swap(w.to.pinName) } : w.to,
      })),
    };
    expect(brightnessAt(1023, reversed)).toBe(0);
    expect(failed(stmivac.solution, reversed)).toContain(
      "Knoflík na obvodu: naplno otočený rozsvítí LED",
    );
  });

  it("nevede proud: 5V a zem se přes knoflík nespojí", () => {
    /* LED otočená obráceně mezi zemí (anoda) a 5V (katoda), s rezistorem.
       Kdyby knoflík vedl, síť 5V by se tvářila jako zem, síť země by
       nesla napětí – a obrácená LED by se rozsvítila. */
    const uno = circuit.comps.find((c) => c.type === "arduino-uno")!;
    const trap: Circuit = {
      comps: [
        ...circuit.comps,
        { id: "past-led", type: "led-red", x: 400, y: 0, rotation: 0 },
        { id: "past-r", type: "resistor-220", x: 480, y: 0, rotation: 0 },
      ],
      wires: [
        ...circuit.wires,
        { id: "past-1", from: { compId: uno.id, pinName: "GND-3" }, to: { compId: "past-r", pinName: "a" } },
        { id: "past-2", from: { compId: "past-r", pinName: "b" }, to: { compId: "past-led", pinName: "anode" } },
        { id: "past-3", from: { compId: "past-led", pinName: "cathode" }, to: { compId: knob, pinName: "terminal-b" } },
      ],
    };
    const run = runProgram(stmivac.solution, trap, {
      iterations: 2,
      inputs: { analog: new Map([[knob, 1023]]) },
    });
    const trapLed = run.frames.flatMap((f) => f.leds.filter((l) => l.compId === "past-led"));
    expect(trapLed.every((l) => l.brightness === 0)).toBe(true);
  });
});
