import { equivalentPins, getComponentSpec, pinLabel, pinShort } from "@/features/circuit/components";
import { pinKey, resolveNets } from "@/features/circuit/nets";
import { findPath } from "@/features/circuit/paths";
import {
  checkWiring,
  type ConnectionSpec,
  type PartSpec,
  type WiringSpec,
} from "@/features/circuit/wiring-check";
import type { Circuit, ComponentType, PinRef } from "@/features/circuit/types";
import { occupiedSockets } from "@/features/circuit/occupancy";
import { usableEnds } from "./free-spots";

/**
 * Dovětek kroku, když jsou všechny piny Arduina, na které krok vede,
 * obsazené a blikají místa ve stejné síti (lišta, sloupec, nožička).
 */
export const SAME_NET_NOTE =
  "Ten pin Arduina už drátek má a druhý neunese. Blikají místa, kam z něj už vede – drátek veď tam.";

/**
 * Zapojení rozložené na kroky.
 *
 * ── Co tím opravujeme ──────────────────────────────────────────────────────
 * Krok „zapoj obvod" ukazoval prázdnou plochu, paletu a větu „spoj součástky
 * drátky". Dospělý to zvládne, desetileté dítě ne — je to vhození do vody.
 * Zadání lekce přitom už teď popisuje spoje po jednom; stačí je nepředložit
 * všechny naráz, ale jeden po druhém, a u každého říct, kam se má kliknout.
 *
 * Kroky jsou dvojího druhu:
 *   1. „polož součástku" — dokud není na desce, nemá smysl mluvit o drátku
 *   2. „spoj tohle s tímhle" — jeden spoj ze zadání
 *
 * Pořadí je pořadí ze zadání lekce. Autor lekce ho píše tak, jak by obvod
 * stavěl člověk, a to je zároveň nejlepší pořadí pro učení.
 */

export type StepKind = "place" | "connect";

export interface WiringStep {
  kind: StepKind;
  /** Krátká věta v rozkazovacím způsobu: „Polož LED na desku." */
  instruction: string;
  /** Proč to tak je. Ukáže se pod instrukcí. */
  detail?: string;
  /** Součástka, kterou má dítě vzít z palety. Jen u `place`. */
  place?: ComponentType;
  /**
   * Pin Arduina, ke kterému součástka povede. Jen u `place`. „Zapoj to
   * za mě" podle něj zapíchne součástku do desky nad ten pin, aby drátek
   * šel skoro svisle.
   */
  near?: string;
  /**
   * O kolik roztečí vedle pinu `near` má součástka sednout. LED, která
   * vede přes rezistor, nechá místo přímo nad pinem jemu — jinak by ho
   * zabrala sama a rezistor by skončil stranou.
   */
  nearOffset?: number;
  /**
   * Piny, které má krok spojit — plocha je zvýrazní. Jen u `connect`.
   *
   * Je to `from` a `to` za sebou. Zvýraznění mezi nimi nerozlišuje, ale
   * „zapoj to za mě" ano: musí vědět, kde drátek začíná a kde končí.
   * Proto se to nesestavuje ručně na každém místě, ale v `connectStep`.
   */
  pins: PinRef[];
  /** Odkud drátek vede. Kterýkoli z nich; je jich víc u zaměnitelných pinů. */
  from: PinRef[];
  /** Kam drátek vede. */
  to: PinRef[];
  /** Je krok hotový? */
  done: boolean;
  /**
   * Co je konkrétně špatně, když už dítě něco zapojilo, ale nesedí to.
   *
   * Prázdné „zbývá" je u obvodu, který vypadá hotově, k ničemu — dítě vidí
   * dva drátky a nemá jak poznat, proč se krok neodškrtl.
   */
  warning?: string;
}

/**
 * Krok „spoj tohle s tímhle".
 *
 * Jediné místo, kde se `pins` skládá z konců spoje. Kdyby se to psalo na
 * každém místě zvlášť, rozešlo by se to — a „zapoj to za mě" by natáhlo
 * drátek mezi dva piny, které spolu nemají nic společného.
 */
function connectStep(step: Omit<WiringStep, "kind" | "pins">): WiringStep {
  return { ...step, kind: "connect", pins: [...step.from, ...step.to] };
}

/** Kolik kusů dané součástky zadání chce. */
function requiredCounts(spec: WiringSpec): Map<ComponentType, number> {
  const counts = new Map<ComponentType, number>();
  for (const part of spec.parts) {
    counts.set(part.type, (counts.get(part.type) ?? 0) + 1);
  }
  return counts;
}

/** Splňuje obvod tenhle jeden spoj? */
function connectionSatisfied(
  circuit: Circuit,
  conn: ConnectionSpec,
  roles: Record<string, string> | null,
  nets: ReturnType<typeof resolveNets>,
): boolean {
  const fromId = roles?.[conn.from.role];
  const toId = roles?.[conn.to.role];
  if (!fromId || !toId) return false;

  /* Kterákoli nožička téže strany tlačítka: strany jsou uvnitř spojené. */
  const fromPins = equivalentPins(typeOf(circuit, fromId), conn.from.pin);
  const toPins = equivalentPins(typeOf(circuit, toId), conn.to.pin);
  let result: ReturnType<typeof findPath> | null = null;
  for (const fp of fromPins) {
    for (const tp of toPins) {
      const r = findPath(circuit, pinKey(fromId, fp), pinKey(toId, tp), {
        through: conn.through,
        maxHops: conn.through?.length ?? 0,
        nets,
      });
      if (r.found) {
        result = r;
        break;
      }
    }
    if (result) break;
  }

  if (!result) return false;
  /* `through` je seznam POVOLENÝCH typů, ne vyžadovaných — na to, že tam
     rezistor opravdu je, se musí doptat zvlášť. */
  return (conn.through ?? []).every((type) => result.through.includes(type));
}

/**
 * Kroky zapojení pro daný obvod.
 *
 * Počítá se z aktuálního stavu, takže se kroky samy odškrtávají, jak dítě
 * zapojuje — a to i tehdy, když je udělá v jiném pořadí, než navrhujeme.
 * Návod nemá být klec.
 */
export function wiringSteps(circuit: Circuit, spec: WiringSpec): WiringStep[] {
  const steps: WiringStep[] = [];

  /* Spoje. Role se přiřadí jednou — kontrola je umí dohledat i u obvodu,
        který ještě není hotový. Spoje jdou z kontroly, ne ze zadání: řada
        LED s rezistorem je v nich rozbalená do TÉ strany, kterou dítě staví.
        Jinak by průvodce ukazoval rezistor na anodě, zatímco obvod ho má na
        katodě, a krok by se neodškrtl ani u hotového obvodu. */
  const wiring = checkWiring(circuit, spec);
  const nets = resolveNets(circuit);
  const connections = wiring.connections;
  const withConnections: WiringSpec = { ...spec, connections };

  /* Blikat má jen to, kam se drátek opravdu zapíchne (viz `usableEnds`). */
  const taken = occupiedSockets(circuit);
  const ends = (refs: PinRef[], done: boolean, near: PinRef[] = []) =>
    done ? { pins: refs, sameNet: false } : usableEnds(circuit, refs, taken, near);
  const withNote = (detail: string | undefined, ...sides: { sameNet: boolean }[]) =>
    sides.some((s) => s.sameNet) ? [detail, SAME_NET_NOTE].filter(Boolean).join(" ") : detail;

  /* 1. Součástky, které ještě nejsou na desce. Arduino a breadboard se
        nepočítají — ty tam leží od začátku. */
  const present = new Map<ComponentType, number>();
  for (const comp of circuit.comps) {
    present.set(comp.type, (present.get(comp.type) ?? 0) + 1);
  }

  for (const [type, needed] of requiredCounts(spec)) {
    if (type === "arduino-uno" || type === "breadboard-half") continue;

    const have = present.get(type) ?? 0;
    /* Název z lekce, ne z registru: autor lekce píše „červená LED", registr
       „LED červená". A za dvojtečkou stojí první pád, takže odpadá i
       skloňování, které by se jinak muselo řešit u každé součástky. */
    const labels = spec.parts.filter((p) => p.type === type).map((p) => p.label);
    const label = labels[0] ?? getComponentSpec(type).label;
    /* Dvě pojmenované součástky („tlačítko hráče 1“ a „… hráče 2“) se pokládají
       každá pod svým jménem. S počítadlem by druhý krok zněl „tlačítko
       hráče 1 (2. ze 2)“. „Rezistor“ a „druhý rezistor“ zůstávají na počítadle. */
    const named =
      needed > 1 &&
      new Set(labels).size === needed &&
      new Set(labels.map((l) => l.split(" ")[0])).size === 1;

    for (let i = 0; i < needed; i++) {
      steps.push({
        kind: "place",
        /* Krátká věta v rozkazovacím způsobu. Instrukce se čte koutkem oka
           uprostřed práce, takže se musí vejít na jeden řádek — dvouřádkový
           nadpis plný šipek a závorek dítě přeskočí. */
        instruction: named
          ? `Polož na desku: ${labels[i]}`
          : needed > 1
            ? `Polož na desku: ${label} (${i + 1}. ze ${needed})`
            : `Polož na desku: ${label}`,
        detail: getComponentSpec(type).intro?.what,
        place: type,
        ...nearPin(withConnections, type, i),
        pins: [],
        from: [],
        to: [],
        done: i < have,
      });
    }
  }


  /* Role, které v zadání nefigurují jako konec žádného spoje. Jsou to
     mezičlánky (rezistory) a jejich název se hodí do instrukce. */
  const endpoints = new Set<string>();
  for (const conn of connections) {
    endpoints.add(conn.from.role);
    endpoints.add(conn.to.role);
  }

  for (const conn of connections) {
    const fromId = wiring.roles?.[conn.from.role];
    const toId = wiring.roles?.[conn.to.role];

    const fromPart = spec.parts.find((p) => p.role === conn.from.role);
    const toPart = spec.parts.find((p) => p.role === conn.to.role);
    if (!fromPart || !toPart) continue;

    /* „Arduino — pin 8" je pro dítě dvakrát totéž; stačí „pin 8".
       U součástky naopak samotné „delší nožička" nestačí — musí se vědět
       čí. Proto se název píše jen tam, kde nese informaci. */
    const fromWhat = describe(fromPart, conn.from.pin);
    const toWhat = describe(toPart, conn.to.pin);

    const fromPin: PinRef | null = fromId ? { compId: fromId, pinName: conn.from.pin } : null;
    const toPin: PinRef | null = toId ? { compId: toId, pinName: conn.to.pin } : null;

    /* Zem je zem: když krok vede na GND, blikají všechny tři GND piny
       Arduina. Jsou vnitřně propojené a dítě si smí vybrat kterýkoli. */
    const toPins: PinRef[] = toPin ? expandGround(toPart, toPin) : [];
    const fromPins: PinRef[] = fromPin ? expandGround(fromPart, fromPin) : [];

    const satisfied = connectionSatisfied(circuit, conn, wiring.roles, nets);
    const via = conn.through ?? [];

    /* Spoj bez mezičlánku je jeden drátek a jeden krok. */
    if (via.length === 0) {
      const a = ends(fromPins, satisfied, toPins);
      const b = ends(toPins, satisfied, a.pins);
      steps.push(
        connectStep({
          instruction: `${fromWhat} → ${toWhat}`,
          detail: withNote(conn.hint, a, b),
          from: a.pins,
          to: b.pins,
          done: satisfied,
        }),
      );
      continue;
    }

    /* Spoj přes rezistor jsou DVA drátky. Jako jeden krok se choval
       špatně: dítě natáhlo první drátek, v seznamu se nic nestalo a
       nemělo jak poznat, že je na dobré cestě. Tak se to rozpadne na
       dva kroky, každý za jeden drátek. */
    const viaType = via[0]!;
    const viaLabel =
      spec.parts.find((p) => p.type === viaType && !endpoints.has(p.role))?.label ??
      getComponentSpec(viaType).label;
    const viaComp = fromPin ? pickBridge(circuit, viaType, fromPin, nets) : null;
    const viaPins = viaComp
      ? getComponentSpec(viaType).pins.map((pin) => ({ compId: viaComp, pinName: pin.name }))
      : [];

    /* První půlka je hotová, jakmile mezičlánek visí na výchozím pinu. */
    const firstDone =
      satisfied ||
      Boolean(
        viaComp &&
          fromPin &&
          getComponentSpec(viaType).pins.some((pin) =>
            nets.connected(pinKey(viaComp, pin.name), pinKey(fromPin.compId, fromPin.pinName)),
          ),
      );

    const firstFrom = ends(fromPins, firstDone, viaPins);
    steps.push(
      connectStep({
        instruction: `${fromWhat} → ${viaLabel}`,
        detail: withNote(
          `Začni tady: ${longHint(fromPart, conn.from.pin)}. Skonči na kterékoli nožičce ` +
            "další součástky, na straně nezáleží.",
          firstFrom,
        ),
        from: firstFrom.pins,
        to: viaPins,
        done: firstDone,
      }),
    );

    /* Nejčastější chyba, kterou obvod nedá najevo: oba drátky skončí na
       TÉŽE nožičce. Vypadá to zapojeně, ale proud mezičlánek obejde —
       u rezistoru to znamená, že LED nechrání vůbec. */
    const shorted =
      !satisfied &&
      Boolean(fromPin && toPin && nets.connected(
        pinKey(fromPin.compId, fromPin.pinName),
        pinKey(toPin.compId, toPin.pinName),
      ));

    /* V druhém kroku se zvýrazní jen ta nožička, na které ještě drát
       není. Zvýrazňovat obě je past: dítě klepne na tu, která už drát má,
       oba spoje skončí na jedné straně a rezistor je přemostěný. Udělal
       jsem tu chybu při zkoušení sám. */
    const freePins = viaComp
      ? viaPins.filter(
          (pin) =>
            !fromPin ||
            !nets.connected(
              pinKey(pin.compId, pin.pinName),
              pinKey(fromPin.compId, fromPin.pinName),
            ),
        )
      : [];

    const secondTo = ends(toPins, satisfied, freePins.length > 0 ? freePins : viaPins);
    steps.push(
      connectStep({
        instruction: `${viaLabel} → ${toWhat}`,
        detail: withNote(
          `Začni z DRUHÉ nožičky, té volné. Skonči tady: ${longHint(toPart, conn.to.pin)}. ${conn.hint}`,
          secondTo,
        ),
        from: freePins.length > 0 ? freePins : viaPins,
        to: secondTo.pins,
        done: satisfied,
        warning: shorted
          ? "Oba drátky ti vedou na tutéž nožičku — proud tak součástku obejde, jako by " +
            "tam nebyla. Přesuň jeden z nich na jinou nožičku."
          : undefined,
      }),
    );
  }

  /* Tlačítko, jehož dvě strany sdílí síť: stisk by nic nezměnil, protože
     breadboard je spojuje sám. Nejčastěji otočené na jedné polovině desky —
     obě nožičky sedí ve stejném sloupci. Stejná rodina chyb jako přemostěný
     rezistor, a dítě jí neuvidí, pokud mu to nikdo neřekne. */
  for (const part of spec.parts) {
    if (part.type !== "pushbutton") continue;
    const id = wiring.roles?.[part.role];
    if (!id) continue;

    if (nets.connected(pinKey(id, "1a"), pinKey(id, "2a"))) {
      const step = steps.find((st) => !st.done) ?? steps[steps.length - 1];
      if (step) {
        step.warning =
          "Tlačítko je otočené špatně — jeho dvě strany spojuje breadboard, takže je " +
          "pořád stisknuté. Otoč ho (tlačítko Otočit) nebo ho posaď přes prostřední drážku.";
      }
      continue;
    }

    /* Oba drátky (pin i zem) končí na TÉŽE straně tlačítka. Nožičky jedné
       strany jsou uvnitř spojené pořád, takže pin je trvale na zemi a stisk
       nic nezmění. Typicky po otočení tlačítka, které už mělo drátky. */
    const outside = spec.connections
      .filter((c) => c.from.role === part.role || c.to.role === part.role)
      .map((c) => (c.from.role === part.role ? c.to : c.from))
      .map((end) => {
        const endId = wiring.roles?.[end.role];
        return endId ? pinKey(endId, end.pin) : null;
      })
      .filter((k): k is string => k !== null);
    const touchesSide = (side: "1" | "2", key: string) =>
      equivalentPins("pushbutton", `${side}a`).some((p) => nets.connected(pinKey(id, p), key));
    const sameSide = (["1", "2"] as const).some(
      (side) => outside.length >= 2 && outside.every((key) => touchesSide(side, key)),
    );
    if (sameSide) {
      const step = steps.find((st) => !st.done) ?? steps[steps.length - 1];
      if (step) {
        step.warning =
          "Oba drátky vedou na stejnou stranu tlačítka. Ta je uvnitř spojená, " +
          "takže stisk nic nezmění. Otoč tlačítko (tlačítko Otočit), nebo přesuň jeden " +
          "drátek na tu druhou.";
      }
    }
  }

  return steps;
}

/**
 * Pin Arduina, ke kterému povede i-tá součástka daného typu.
 *
 * Koncová součástka (LED, tlačítko, bzučák) se hledá ve spojích podle své
 * role; zem se bere jen tehdy, když jiný pin není — k zemi vede kdeco.
 * Mezičlánek (rezistor) koncem žádného spoje není, a tak dostane pin
 * i-tého spoje, který přes něj vede.
 */
function nearPin(
  spec: WiringSpec,
  type: ComponentType,
  index: number,
): { near?: string; nearOffset?: number } {
  const arduinoRoles = new Set(
    spec.parts.filter((p) => p.type === "arduino-uno").map((p) => p.role),
  );
  const arduinoPinOf = (conn: ConnectionSpec): string | undefined =>
    arduinoRoles.has(conn.from.role)
      ? conn.from.pin
      : arduinoRoles.has(conn.to.role)
        ? conn.to.pin
        : undefined;

  const role = spec.parts.filter((p) => p.type === type)[index]?.role;
  const touching = spec.connections.filter(
    (c) => c.from.role === role || c.to.role === role,
  );

  if (touching.length > 0) {
    const main =
      touching.find((c) => !arduinoPinOf(c)?.startsWith("GND") && arduinoPinOf(c)) ??
      touching.find((c) => arduinoPinOf(c));
    if (!main) return {};
    /* Rezistor (4 rozteče) + volný sloupec + nožička LED. */
    return { near: arduinoPinOf(main), nearOffset: main.through?.length ? -6 : 0 };
  }

  const via = spec.connections.filter((c) => c.through?.includes(type))[index];
  return via ? { near: arduinoPinOf(via), nearOffset: 0 } : {};
}

function typeOf(circuit: Circuit, compId: string): ComponentType {
  return circuit.comps.find((c) => c.id === compId)?.type ?? "led-red";
}

/**
 * Zaměnitelné piny jednoho konce spoje.
 *
 * GND Arduina jsou jedna zem, takže všechny tři. Strana tlačítka jsou dvě
 * nožičky, které jsou uvnitř spojené — zvýrazní se obě, ať dítě trefí
 * kteroukoli. Ostatní piny beze změny.
 */
function expandGround(part: PartSpec, pin: PinRef): PinRef[] {
  if (part.type === "pushbutton") {
    return equivalentPins(part.type, pin.pinName).map((name) => ({ compId: pin.compId, pinName: name }));
  }
  if (part.type !== "arduino-uno" || !pin.pinName.startsWith("GND")) return [pin];

  return getComponentSpec("arduino-uno")
    .pins.filter((p) => p.name.startsWith("GND"))
    .map((p) => ({ compId: pin.compId, pinName: p.name }));
}

/**
 * Jak se o pinu mluví v krátké instrukci.
 *
 * U Arduina samotné jméno pinu stačí — „pin 8 na Arduinu" je dvakrát
 * totéž, protože jiná deska na ploše není. U součástky se název musí
 * říct, jinak „+" nedává smysl.
 *
 * Čeština se tomu brání: každá vazba by chtěla jiný pád. Proto to není
 * věta, ale fráze v prvním pádu — ta jde vedle šipky použít vždycky.
 */
function describe(part: PartSpec, pin: string): string {
  const short = pinShort(part.type, pin);
  if (part.type === "arduino-uno") return short;
  if (short === part.label) return part.label;
  return `${part.label} ${short}`;
}

/** Delší popis konce drátku. V prvním pádu, proto za dvojtečku („Skonči tady: …“). */
function longHint(part: PartSpec, pin: string): string {
  const label = pinLabel(part.type, pin);
  return part.type === "arduino-uno" ? `${label} na Arduinu` : `${part.label}, ${label}`;
}

/**
 * Který mezičlánek dítě právě používá.
 *
 * Přednost má ten, který už na výchozím pinu visí — na tom dítě pracuje.
 * Jinak první nezapojený, protože k tomu nejspíš sáhne. Když jsou všechny
 * zapojené, vrátí první; kroky jsou pak stejně hotové.
 */
function pickBridge(
  circuit: Circuit,
  type: ComponentType,
  from: PinRef,
  nets: ReturnType<typeof resolveNets>,
): string | null {
  const candidates = circuit.comps.filter((c) => c.type === type);
  if (candidates.length === 0) return null;

  const pins = getComponentSpec(type).pins;
  const touchesFrom = (id: string) =>
    pins.some((pin) => nets.connected(pinKey(id, pin.name), pinKey(from.compId, from.pinName)));
  /* Volný = žádná nožička nesdílí síť s jinou součástkou. Dřív se to
     poznávalo podle drátků vedoucích PŘÍMO na nožičky; „zapoj to za mě"
     ale vede drátky do dírek vedle nich, takže každý rezistor vypadal
     volně — a v semaforu dostaly D2 i D3 tentýž, tedy zkrat. */
  const board = new Set(
    circuit.comps.filter((c) => c.type === "breadboard-half").map((c) => c.id),
  );
  const isFree = (id: string) =>
    pins.every((pin) =>
      nets
        .members(nets.netOf(pinKey(id, pin.name)))
        .every((key) => {
          const owner = key.slice(0, key.indexOf("#"));
          return owner === id || board.has(owner);
        }),
    );

  return (
    candidates.find((c) => touchesFrom(c.id))?.id ??
    candidates.find((c) => isFree(c.id))?.id ??
    candidates[0]!.id
  );
}

/** První nesplněný krok. Null, když je hotovo. */
export function currentStep(steps: WiringStep[]): WiringStep | null {
  return steps.find((s) => !s.done) ?? null;
}
