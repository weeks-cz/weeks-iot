import { getComponentSpec } from "@/features/circuit/components";
import { PITCH } from "@/features/circuit/constants";
import { pinKey, resolveNets } from "@/features/circuit/nets";
import { resolvePinPosition } from "@/features/circuit/pins";
import { occupiedSockets } from "@/features/circuit/occupancy";
import type { Circuit, PinRef, Wire } from "@/features/circuit/types";
import {
  findBoard,
  freeHoleInColumn,
  freeRailHole,
  groundRailFor,
  holePosition,
  placeOnBoard,
  plugged,
  powerRailFor,
} from "./board-plan";
import type { WiringStep } from "./wiring-steps";

/**
 * Provedení jednoho kroku zapojení za dítě.
 *
 * ── Proč po krocích, a ne celý obvod naráz ─────────────────────────────────
 * Zaseknout se na zapojování znamenalo konec lekce: tlačítko „Napsat
 * program" se objeví teprve, když zapojení sedí, a nápovědy jednou dojdou.
 * Kdo se nedostal přes drátky, nedostal se ke kódu vůbec.
 *
 * Nabízí se hotový obvod jedním kliknutím. Jenže tím by dítě přišlo o celý
 * krok — a hlavně by nevidělo, CO se stalo. Jeden krok znamená jednu
 * součástku nebo jeden drátek: na ploše je vidět, co přibylo, a další
 * krok už dítě většinou udělá samo.
 *
 * ── Proč se nepoužije referenceCircuit ─────────────────────────────────────
 * `referenceCircuit()` staví obvod od nuly a součástky skládá do řady.
 * Dítěti by přeskládal desku pod rukama a breadboard, na který zrovna
 * kouká, by úplně obešel. Tohle staví na tom, co už na ploše je.
 *
 * ── Do desky, jako na táboře ───────────────────────────────────────────────
 * Součástka se zapíchne do volných sloupců breadboardu co nejblíž nad
 * pinem Arduina, na který povede; drátky končí v dírkách vedle nožiček
 * a zem jde přes lištu −. Pravidla a proč jsou bezpečná: `board-plan.ts`.
 * Co už dítě položilo samo, se nepřesouvá — drátek k tomu vede tam, kde to
 * leží.
 */
export function applyStep(circuit: Circuit, step: WiringStep): Circuit {
  if (step.kind === "place") {
    if (!step.place) return circuit;

    const board = findBoard(circuit);
    const onBoard = board
      ? placeOnBoard(circuit, board, step.place, targetX(circuit, step.near, step.nearOffset))
      : null;

    return {
      ...circuit,
      comps: [
        ...circuit.comps,
        {
          id: crypto.randomUUID(),
          type: step.place,
          ...(onBoard ?? freeSpot(circuit)),
          rotation: 0,
        },
      ],
    };
  }

  /* Pin Arduina, do kterého už něco vede, se znovu nepoužije – jeden konec
     drátku na jednom pinu. Zem má tři piny, takže volných bývá dost.

     5V je ale jen jeden. Když ho už zabral jiný drátek (lampička má dva
     senzory), vezme se místo něj volná dírka desky, která je s ním spojená
     – typicky lišta +. Bez toho by krok „Zapoj za mě“ nic neudělal
     a dítě by v zapojení uvízlo. */
  const taken = occupiedSockets(circuit);
  const free = (refs: PinRef[]) => {
    const open = refs.filter((r) => !taken.has(pinKey(r.compId, r.pinName)));
    return open.length > 0 ? open : sameNetHoles(circuit, refs, taken);
  };
  const pair = closestPair(circuit, free(step.from), free(step.to));
  if (!pair) return circuit;

  return {
    ...circuit,
    wires: [...circuit.wires, ...wiresFor(circuit, pair[0], pair[1], step.to)],
  };
}

/**
 * Volná místa ve stejné síti jako obsazený pin Arduina.
 *
 * Síť je elektricky totéž místo: drátek do dírky na liště +, která už vede
 * na 5V, je stejný spoj jako drátek přímo na 5V. Přednost mají dírky desky;
 * když žádná není (dítě vedlo 5V rovnou k fotorezistoru vedle desky), vezme
 * se nožička součástky v téže síti – ta víc drátků unese.
 */
function sameNetHoles(circuit: Circuit, refs: PinRef[], taken: ReadonlySet<string>): PinRef[] {
  const arduinoRefs = refs.filter((r) => isArduinoPin(circuit, r));
  if (arduinoRefs.length === 0) return [];
  const nets = resolveNets(circuit);
  const linked = (key: string) =>
    arduinoRefs.some((r) => nets.connected(key, pinKey(r.compId, r.pinName)));

  const board = findBoard(circuit);
  if (board) {
    const holes = getComponentSpec("breadboard-half")
      .pins.map((p) => p.name)
      .filter((name) => !taken.has(pinKey(board.id, name)) && linked(pinKey(board.id, name)))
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

/** Vodorovná poloha pinu Arduina, nad kterým má součástka ležet. */
function targetX(
  circuit: Circuit,
  pinName: string | undefined,
  offset = 0,
): number | undefined {
  if (!pinName) return undefined;
  const arduino = circuit.comps.find((c) => c.type === "arduino-uno");
  const x = arduino ? resolvePinPosition(arduino, pinName)?.x : undefined;
  return x === undefined ? undefined : x + offset * PITCH;
}

function isArduinoPin(circuit: Circuit, ref: PinRef): boolean {
  return circuit.comps.find((c) => c.id === ref.compId)?.type === "arduino-uno";
}

function isGround(circuit: Circuit, ref: PinRef): boolean {
  return isArduinoPin(circuit, ref) && ref.pinName.startsWith("GND");
}

/** Napájecí pin Arduina (5V, 3V3). Vede se k němu lišta +. */
function isPower(circuit: Circuit, ref: PinRef): boolean {
  return isArduinoPin(circuit, ref) && (ref.pinName === "5V" || ref.pinName === "3V3");
}

function positionOf(circuit: Circuit, ref: PinRef): { x: number; y: number } {
  const comp = circuit.comps.find((c) => c.id === ref.compId);
  return (comp && resolvePinPosition(comp, ref.pinName)) ?? { x: 0, y: 0 };
}

function wire(from: PinRef, to: PinRef): Wire {
  return { id: crypto.randomUUID(), from, to };
}

/**
 * Drátky pro jeden spoj.
 *
 * Konec, který vede na zapíchnutou nožičku, skončí v jiné dírce téhož
 * sloupce — sloupec je jeden vodič, takže spoj je stejný, jen vypadá jako
 * na skutečné desce a v dírce nejsou dvě věci naráz. Zem vede přes lištu −:
 * sloupec → lišta, a když lišta ještě není u Arduina, i lišta → GND.
 *
 * Konec mimo desku (Arduino, fotorezistor, součástka, kterou dítě nechalo
 * vedle) se připojí napřímo, jako dřív.
 */
function wiresFor(circuit: Circuit, rawFrom: PinRef, rawTo: PinRef, groundOptions: PinRef[]): Wire[] {
  const board = findBoard(circuit);
  if (!board) return [wire(rawFrom, rawTo)];
  const taken = occupiedSockets(circuit);

  /* Zem i napájení ať jsou vždycky „kam". */
  const railEnd = (ref: PinRef) => isGround(circuit, ref) || isPower(circuit, ref);
  const [from, to] = railEnd(rawFrom) && !railEnd(rawTo)
    ? [rawTo, rawFrom]
    : [rawFrom, rawTo];

  const fromSpot = plugged(circuit, board, from);
  const toSpot = plugged(circuit, board, to);
  const hole = (name: string): PinRef => ({ compId: board.id, pinName: name });

  const kind = isGround(circuit, to) ? "ground" : isPower(circuit, to) ? "power" : null;

  if (fromSpot && kind) {
    const rail = kind === "ground" ? groundRailFor(fromSpot) : powerRailFor(fromSpot);
    const railName = freeRailHole(
      circuit,
      board,
      rail,
      holePosition(board, `row-A-${fromSpot.col + 1}`),
    );
    const colName = railName
      ? freeHoleInColumn(circuit, board, fromSpot, holePosition(board, railName))
      : null;

    if (railName && colName) {
      const wires = [wire(hole(colName), hole(railName))];

      /* Lišta ještě nevede k Arduinu? Pak jeden drátek navíc, jen
         jednou – další zemnění (napájení) už na lištu jen přibude. */
      const nets = resolveNets(circuit);
      /* Lišta je jedna síť po celé délce. Lišta − je hotová, je-li spojená
         s kterýmkoli GND; lišta + jen se stejným napájecím pinem (5V ne
         s 3V3). Jinak ji připojí volný pin – jinak by dva piny přišly
         o svůj jediný drátek. */
      const sourcePins = (uno: Circuit["comps"][number]) =>
        getComponentSpec("arduino-uno")
          .pins.filter((p) => (kind === "ground" ? p.name.startsWith("GND") : p.name === to.pinName))
          .map((p) => pinKey(uno.id, p.name));
      const railConnected = circuit.comps.some(
        (c) =>
          c.type === "arduino-uno" &&
          sourcePins(c).some((k) => nets.connected(pinKey(board.id, railName), k)),
      );
      if (!railConnected) {
        const source = kind === "ground"
          ? groundSource(circuit, groundOptions, taken, holePosition(board, railName)) ?? to
          : powerSource(circuit, to, taken, nets);
        const railForSource = source
          ? freeRailHole(circuit, board, rail, positionOf(circuit, source), new Set([railName]))
          : null;
        if (source && railForSource) wires.push(wire(hole(railForSource), source));
      }
      return wires;
    }
  }

  const fromEnd = fromSpot
    ? freeHoleInColumn(circuit, board, fromSpot, positionOf(circuit, to))
    : null;
  const toEnd = toSpot
    ? freeHoleInColumn(
        circuit,
        board,
        toSpot,
        positionOf(circuit, from),
        new Set(fromEnd ? [fromEnd] : []),
      )
    : null;

  return [wire(fromEnd ? hole(fromEnd) : from, toEnd ? hole(toEnd) : to)];
}

/** GND, ke kterému se připojí lišta −: přednostně volný, nejblíž liště. */
function groundSource(
  circuit: Circuit,
  groundOptions: PinRef[],
  taken: ReadonlySet<string>,
  towards: { x: number; y: number },
): PinRef | null {
  const grounds = groundOptions.filter((g) => isGround(circuit, g));
  const freeGround = grounds.filter((g) => !taken.has(pinKey(g.compId, g.pinName)));
  return nearest(circuit, freeGround.length > 0 ? freeGround : grounds, towards);
}

/**
 * Kam připojit lištu +: na napájecí pin, je-li volný. Když už na něm drátek
 * je (třeba k VCC fotorezistoru), na nožičku součástky v téže síti – ta
 * víc drátků unese a spoj je elektricky stejný.
 */
function powerSource(
  circuit: Circuit,
  power: PinRef,
  taken: ReadonlySet<string>,
  nets: ReturnType<typeof resolveNets>,
): PinRef | null {
  if (!taken.has(pinKey(power.compId, power.pinName))) return power;

  for (const comp of circuit.comps) {
    if (comp.type === "arduino-uno" || comp.type === "breadboard-half") continue;
    for (const pin of getComponentSpec(comp.type).pins) {
      if (nets.connected(pinKey(comp.id, pin.name), pinKey(power.compId, power.pinName))) {
        return { compId: comp.id, pinName: pin.name };
      }
    }
  }
  return null;
}

/**
 * Která dvojice konců. Krok jich smí nabízet víc — tři GND, dvě nožičky
 * rezistoru, na kterých nezáleží — a nejkratší drátek je ten, který
 * nepřekříží půl desky.
 */
function closestPair(circuit: Circuit, from: PinRef[], to: PinRef[]): [PinRef, PinRef] | null {
  let best: { pair: [PinRef, PinRef]; dist: number } | null = null;
  for (const f of from) {
    for (const t of to) {
      const a = positionOf(circuit, f);
      const b = positionOf(circuit, t);
      const dist = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (!best || dist < best.dist) best = { pair: [f, t], dist };
    }
  }
  return best?.pair ?? null;
}

/** Z několika zaměnitelných pinů (GND) ten nejbližší. */
function nearest(
  circuit: Circuit,
  options: PinRef[],
  towards: { x: number; y: number },
): PinRef | null {
  let best: { ref: PinRef; dist: number } | null = null;
  for (const ref of options) {
    const pos = positionOf(circuit, ref);
    const dist = Math.abs(pos.x - towards.x) + Math.abs(pos.y - towards.y);
    if (!best || dist < best.dist) best = { ref, dist };
  }
  return best?.ref ?? null;
}

/**
 * Volné místo napravo od všeho, co na ploše je.
 *
 * Záloha pro lekce bez desky, pro součástky, které se do desky nezapichují
 * (fotorezistor), a pro plnou desku.
 */
function freeSpot(circuit: Circuit): { x: number; y: number } {
  const right = circuit.comps.reduce(
    (max, comp) => Math.max(max, comp.x + getComponentSpec(comp.type).spanX * PITCH),
    0,
  );

  return { x: right + 2 * PITCH, y: 2 * PITCH };
}
