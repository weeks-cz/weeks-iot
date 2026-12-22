import { describe, expect, it } from "vitest";
import { pinKey, resolveNets } from "@/features/circuit/nets";
import { checkWiring } from "@/features/circuit/wiring-check";
import type { Circuit } from "@/features/circuit/types";
import { ALL_LESSONS, chytraLampicka } from "../content";
import { applyStep } from "../apply-step";
import { runLessonChecks } from "../run-check";
import { lessonSeedCircuit } from "../seed-circuit";
import { wiringSteps } from "../wiring-steps";

/**
 * „Zapoj to za mě“ je úniková cesta z kroku zapojení. Nesmí uvíznout:
 * když krok nic nepřidá, dítě kliká a nic se neděje. A obvod, který
 * průvodce postaví, musí projít kontrolou zapojení i vzorovým řešením –
 * jinak by „zapoj za mě“ vedlo do slepé uličky v kroku Program.
 */

function buildAll(lesson: (typeof ALL_LESSONS)[number]): { circuit: Circuit; stuck: string | null } {
  let circuit = lessonSeedCircuit(lesson);
  for (let i = 0; i < 80; i++) {
    const next = wiringSteps(circuit, lesson.wiring).find((s) => !s.done);
    if (!next) return { circuit, stuck: null };
    const after = applyStep(circuit, next);
    if (after === circuit) return { circuit, stuck: next.instruction };
    circuit = after;
  }
  return { circuit, stuck: "příliš mnoho kroků" };
}

describe.each(ALL_LESSONS.map((l) => [l.slug, l] as const))("Zapoj za mě – %s", (_slug, lesson) => {
  const { circuit, stuck } = buildAll(lesson);

  it("dojde do konce, žádný krok neuvízne", () => {
    expect(stuck).toBeNull();
  });

  it("postavený obvod projde kontrolou zapojení", () => {
    const result = checkWiring(circuit, lesson.wiring);
    expect(result.issues.map((i) => i.hint)).toEqual([]);
  });

  it("na postaveném obvodu projde vzorové řešení", () => {
    const result = runLessonChecks(lesson, circuit, lesson.solution);
    expect(result.shortCircuit).toBeNull();
    expect(result.outcomes.filter((o) => !o.passed).map((o) => o.label)).toEqual([]);
  });
});

describe("chytrá lampička: napájení dvou senzorů přes lištu +", () => {
  const { circuit } = buildAll(chytraLampicka);
  const board = circuit.comps.find((c) => c.type === "breadboard-half")!;
  const uno = circuit.comps.find((c) => c.type === "arduino-uno")!;
  const nets = resolveNets(circuit);
  const fiveVolts = pinKey(uno.id, "5V");

  it("na pinu 5V je jediný drátek", () => {
    const onFive = circuit.wires.filter(
      (w) =>
        (w.from.compId === uno.id && w.from.pinName === "5V") ||
        (w.to.compId === uno.id && w.to.pinName === "5V"),
    );
    expect(onFive).toHaveLength(1);
  });

  it("5V vede na lištu +", () => {
    const railHoles = circuit.wires
      .flatMap((w) => [w.from, w.to])
      .filter((end) => end.compId === board.id && /^(top|bot)-\+-\d+$/.test(end.pinName));
    expect(railHoles.some((h) => nets.connected(pinKey(h.compId, h.pinName), fiveVolts))).toBe(true);
  });

  it("knoflík i senzor mají napětí z téže sítě jako 5V", () => {
    const knob = circuit.comps.find((c) => c.type === "potentiometer")!;
    const sensor = circuit.comps.find((c) => c.type === "photoresistor")!;
    expect(nets.connected(pinKey(knob.id, "terminal-b"), fiveVolts)).toBe(true);
    expect(nets.connected(pinKey(sensor.id, "vcc"), fiveVolts)).toBe(true);
  });

  it("když 5V předem zabere senzor (dítě ho zapojilo samo), knoflík se i tak připojí", () => {
    /* Obrácené pořadí: senzor drátem přímo na 5V, pak „zapoj za mě“
       u knoflíku. Lišta + se pak napojí na VCC senzoru, protože pin 5V
       je obsazený – spoj je elektricky stejný. */
    let manual = lessonSeedCircuit(chytraLampicka);
    for (let i = 0; i < 40; i++) {
      const next = wiringSteps(manual, chytraLampicka.wiring).find((s) => !s.done);
      if (!next || next.kind !== "place") break;
      manual = applyStep(manual, next);
    }
    const unoM = manual.comps.find((c) => c.type === "arduino-uno")!;
    const sensorM = manual.comps.find((c) => c.type === "photoresistor")!;
    manual = {
      ...manual,
      wires: [
        ...manual.wires,
        { id: "rucne", from: { compId: unoM.id, pinName: "5V" }, to: { compId: sensorM.id, pinName: "vcc" } },
      ],
    };

    for (let i = 0; i < 80; i++) {
      const next = wiringSteps(manual, chytraLampicka.wiring).find((s) => !s.done);
      if (!next) break;
      const after = applyStep(manual, next);
      expect(after, `uvízlo na kroku „${next.instruction}“`).not.toBe(manual);
      manual = after;
    }
    const result = runLessonChecks(chytraLampicka, manual, chytraLampicka.solution);
    expect(result.outcomes.filter((o) => !o.passed).map((o) => o.label)).toEqual([]);
  });
});
