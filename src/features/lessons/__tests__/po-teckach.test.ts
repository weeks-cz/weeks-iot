import { describe, expect, it } from "vitest";
import { pinKey } from "@/features/circuit/nets";
import { occupiedSockets } from "@/features/circuit/occupancy";
import { checkWiring } from "@/features/circuit/wiring-check";
import type { Circuit } from "@/features/circuit/types";
import { ALL_LESSONS, chytraLampicka, ukazatelHladiny } from "../content";
import { applyStep } from "../apply-step";
import { lessonSeedCircuit } from "../seed-circuit";
import { SAME_NET_NOTE, wiringSteps, type WiringStep } from "../wiring-steps";

/**
 * Dítě, které jde doslova po blikajících tečkách: součástku položí, kam
 * ukáže návod, a drátek natáhne z první blikající tečky na první blikající
 * tečku na druhé straně – rovnou, bez lišt a bez přemýšlení.
 *
 * Takhle zapojoval nezávislý tester (29. 12. 2026) a narazil na tečky na
 * obsazených pinech: čtvrtá zem v ukazateli hladiny a druhé 5V v lampičce
 * blikaly tam, kam už žádný drátek nejde.
 */
function followDots(lesson: (typeof ALL_LESSONS)[number]) {
  let circuit: Circuit = lessonSeedCircuit(lesson);
  const visited: WiringStep[] = [];
  let lastInstruction = "";
  let repeats = 0;

  for (let i = 0; i < 80; i++) {
    const next = wiringSteps(circuit, lesson.wiring).find((s) => !s.done);
    if (!next) return { circuit, visited, stuck: null as string | null };
    visited.push(next);

    if (next.instruction === lastInstruction) repeats += 1;
    else repeats = 0;
    if (repeats > 1) return { circuit, visited, stuck: next.instruction };
    lastInstruction = next.instruction;

    if (next.kind === "place") {
      circuit = applyStep(circuit, next);
      continue;
    }

    const taken = occupiedSockets(circuit);
    const a = next.from.find((p) => !taken.has(pinKey(p.compId, p.pinName)));
    const b = next.to.find((p) => !taken.has(pinKey(p.compId, p.pinName)));
    if (!a || !b) return { circuit, visited, stuck: next.instruction };
    circuit = { ...circuit, wires: [...circuit.wires, { id: `w${i}`, from: a, to: b }] };
  }
  return { circuit, visited, stuck: "příliš mnoho kroků" };
}

describe.each(ALL_LESSONS.map((l) => [l.slug, l] as const))("Po tečkách – %s", (_slug, lesson) => {
  it("žádná blikající tečka neleží na obsazeném pinu nebo dírce", () => {
    let circuit: Circuit = lessonSeedCircuit(lesson);
    for (let i = 0; i < 80; i++) {
      const next = wiringSteps(circuit, lesson.wiring).find((s) => !s.done);
      if (!next) break;
      const taken = occupiedSockets(circuit);
      const blocked = next.pins.filter((p) => taken.has(pinKey(p.compId, p.pinName)));
      expect(blocked, `krok „${next.instruction}“`).toEqual([]);
      const after = applyStep(circuit, next);
      if (after === circuit) break;
      circuit = after;
    }
  });

  it("zapojí se celé jen podle teček a projde kontrolou", () => {
    const { circuit, stuck } = followDots(lesson);
    expect(stuck).toBeNull();
    expect(checkWiring(circuit, lesson.wiring).issues.map((i) => i.hint)).toEqual([]);
  });
});

describe("když jsou piny Arduina obsazené, návod řekne proč", () => {
  it("ukazatel hladiny: čtvrtá zem bliká jinde než na třech obsazených GND", () => {
    const { visited } = followDots(ukazatelHladiny);
    const lastGround = visited.filter((s) => / → GND$/.test(s.instruction)).at(-1)!;
    expect(lastGround.to.some((p) => p.pinName.startsWith("GND"))).toBe(false);
    expect(lastGround.detail).toContain(SAME_NET_NOTE);
  });

  it("lampička: druhé 5V bliká tam, kam 5V už vede", () => {
    const { visited } = followDots(chytraLampicka);
    const sensorPower = visited.filter((s) => /senzor VCC|fotorezistor VCC/i.test(s.instruction)).at(-1)!;
    expect(sensorPower, "krok napájení senzoru").toBeDefined();
    expect(sensorPower.detail).toContain(SAME_NET_NOTE);
  });
});
