import { getComponentSpec } from "@/features/circuit/components";
import { pinKey, resolveNets } from "@/features/circuit/nets";
import { occupiedSockets } from "@/features/circuit/occupancy";
import { drawBounds, resolvePinPosition } from "@/features/circuit/pins";
import type { Circuit, PinRef } from "@/features/circuit/types";

/**
 * Kam se drátek opravdu dá zapíchnout.
 *
 * Pin Arduina i dírka desky unesou jeden konec drátku. Průvodce dřív
 * rozblikal všechny tři GND, i ty obsazené – dítě klepnulo na obsazený,
 * nic se nestalo a nevědělo proč. A když byly obsazené všechny (čtvrtá
 * zem v ukazateli hladiny, druhé 5V v lampičce), blikalo jen to, kam už
 * nic nejde.
 *
 * Vrací volné piny z `refs`. Když volný není žádný, vrátí volná místa ve
 * STEJNÉ SÍTI (`sameNet: true`): dírku na liště nebo ve sloupci, kam ten pin
 * už vede, a jinak nožičku součástky v téže síti. Elektricky je to totéž
 * místo.
 */
export function usableEnds(
  circuit: Circuit,
  refs: PinRef[],
  taken: ReadonlySet<string> = occupiedSockets(circuit),
  /* Druhý konec drátku. Náhradních míst bývá hodně (celá lišta, nožičky
     tří součástek) a blikat všechna mate – nechají se ta nejbližší. */
  near: PinRef[] = [],
): { pins: PinRef[]; sameNet: boolean } {
  const open = refs.filter((r) => !taken.has(pinKey(r.compId, r.pinName)));
  if (open.length > 0 || refs.length === 0) return { pins: open, sameNet: false };
  const spots = sameNetSpots(circuit, refs, taken);
  /* Dírky jsou si rovné (kterákoli na liště), nožička se ukáže jen jedna:
     čtyři blikající nožičky na čtyřech součástkách vypadají jako úkol
     spojit je mezi sebou. */
  const onBoard = spots[0] && circuit.comps.find((c) => c.id === spots[0]!.compId)?.type === "breadboard-half";
  const alt = nearest(circuit, spots, near, onBoard ? MAX_SAME_NET_SPOTS : 1);
  return alt.length > 0 ? { pins: alt, sameNet: true } : { pins: refs, sameNet: false };
}

const MAX_SAME_NET_SPOTS = 3;

function nearest(circuit: Circuit, spots: PinRef[], near: PinRef[], limit: number): PinRef[] {
  const pos = (ref: PinRef) => {
    const comp = circuit.comps.find((c) => c.id === ref.compId);
    return comp ? resolvePinPosition(comp, ref.pinName) : null;
  };
  const anchors = near.map(pos).filter((p): p is { x: number; y: number } => p !== null);
  if (anchors.length === 0) return spots.slice(0, limit);
  const dist = (ref: PinRef) => {
    const p = pos(ref);
    return p ? Math.min(...anchors.map((a) => Math.hypot(a.x - p.x, a.y - p.y))) : Infinity;
  };
  return [...spots].sort((a, b) => dist(a) - dist(b)).slice(0, limit);
}

/**
 * Volná místa ve stejné síti jako obsazený pin Arduina.
 *
 * Přednost mají dírky desky; když žádná není (dítě vedlo 5V rovnou
 * k fotorezistoru vedle desky), vezme se nožička součástky v téže síti –
 * ta víc drátků unese.
 */
export function sameNetSpots(circuit: Circuit, refs: PinRef[], taken: ReadonlySet<string>): PinRef[] {
  const arduinoRefs = refs.filter(
    (r) => circuit.comps.find((c) => c.id === r.compId)?.type === "arduino-uno",
  );
  if (arduinoRefs.length === 0) return [];
  const nets = resolveNets(circuit);
  const linked = (key: string) =>
    arduinoRefs.some((r) => nets.connected(key, pinKey(r.compId, r.pinName)));

  const board = circuit.comps.find((c) => c.type === "breadboard-half");
  if (board) {
    /* Dírka pod kresbou součástky není cíl – klepnutí chytne součástku. */
    const bodies = circuit.comps
      .filter((c) => c.type !== "breadboard-half" && c.type !== "arduino-uno")
      .map(drawBounds);
    const covered = (name: string) => {
      const p = resolvePinPosition(board, name);
      return p !== null && bodies.some((b) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h);
    };
    const holes = getComponentSpec("breadboard-half")
      .pins.map((p) => p.name)
      .filter((name) => !taken.has(pinKey(board.id, name)) && linked(pinKey(board.id, name)))
      .filter((name) => !covered(name))
      .map((name): PinRef => ({ compId: board.id, pinName: name }));
    if (holes.length > 0) return holes;
  }

  const legs: PinRef[] = [];
  for (const comp of circuit.comps) {
    if (comp.type === "arduino-uno" || comp.type === "breadboard-half") continue;
    for (const pin of getComponentSpec(comp.type).pins) {
      if (linked(pinKey(comp.id, pin.name))) legs.push({ compId: comp.id, pinName: pin.name });
    }
  }
  return legs;
}
