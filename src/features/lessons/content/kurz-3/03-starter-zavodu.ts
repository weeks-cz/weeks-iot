import type { SimulationFrame } from "@/features/circuit/simulate";
import { PAUSE_MS, type CheckContext, type Lesson } from "../../types";
import {
  digitalWrite,
  noTone,
  pinMode,
  program,
  repeat,
  tone,
  wait,
} from "@/features/blocks/program";

const NBSP = "\u00a0";

/** Co je v jednu chvíli vidět a slyšet. */
interface Moment {
  red: boolean;
  green: boolean;
  hz: number;
}

/**
 * Průběh závodu bez záblesků: jen stavy, které trvají aspoň `PAUSE_MS`.
 *
 * Mezi „rozsviť“ a „pípni“ uplyne na desce zlomek milisekundy. Kontroly
 * proto nesledují, který z těch dvou příkazů dítě napíše dřív.
 */
function moments(frames: SimulationFrame[], ctx: CheckContext): Moment[] {
  const on = (f: SimulationFrame, role: string) =>
    (f.leds.find((l) => l.compId === ctx.comp(role))?.brightness ?? 0) > 0;
  return frames
    .filter((f) => (f.durationMs ?? 0) >= PAUSE_MS)
    .map((f) => ({
      red: on(f, "cervena"),
      green: on(f, "zelena"),
      hz: Math.max(0, ...f.buzzers.map((b) => b.frequency)),
    }));
}

/** Odpočet: všechno, co se stane, než poprvé naskočí zelená. */
function countdown(all: Moment[]): Moment[] {
  const go = all.findIndex((m) => m.green);
  return go < 0 ? all : all.slice(0, go);
}

const redBlinks = (all: Moment[]) =>
  countdown(all).filter((m, i, list) => m.red && !list[i - 1]?.red).length;

/**
 * Kurz 3, lekce 3 – startér závodu.
 *
 * Opakování dítě zatím používalo jako posuvník (plynulý jas, laser): zajímala
 * ho hodnota. Tady je poprvé jako počítadlo – hodnota se nikde nepoužije
 * a záleží jen na tom, kolikrát proběhne. Přesně třikrát, protože o jednu
 * víc (od 0 do 3) je nejčastější chyba, kterou opakování nabízí.
 *
 * Bez tlačítka schválně: startuje samo a dokola, takže se s ním dá závodit
 * bez rozhodčího. Tři země vystačí s třemi piny GND.
 */
export const starterZavodu: Lesson = {
  slug: "starter-zavodu",
  order: 3,
  title: "Startér závodu",
  goal: "Naučíš se použít opakování jako počítadlo: přesně třikrát a dost.",
  celebrate: {
    title: "odpočítává.",
    line: "Třikrát červená, třikrát pípnutí – a zelená pustí závodníky na trať.",
  },
  minutes: 25,
  legacyTaskId: "beginner-traffic-light",

  brief: [
    "Tři, dva, jedna, teď! Postavíš startér na závody s autíčky. Třikrát blikne červená a pípne, pak naskočí zelená s vyšším tónem.",
    "Bliknutí už umíš. Mohli bychom ho napsat třikrát pod sebe, jenže co když bude příště potřeba deset? Necháš počítat opakování.",
    "Až to bude hotové, postav na stůl dvě autíčka a vyzvi kamaráda. Kdo vyrazí před zelenou, prohrál.",
  ],

  concept: {
    title: "Opakování umí počítat",
    body:
      "U laseru tě zajímalo číslo uvnitř opakování. Tady ho nepoužiješ vůbec. Zajímá tě jen, kolikrát opakování proběhne: " +
      "od 1 do 3 je to třikrát. Od 0 do 3 už čtyřikrát, protože nula se počítá taky. " +
      "Co má být až po odpočtu, patří pod opakování, ne dovnitř.",
  },

  palette: ["breadboard-half", "led-red", "led-green", "resistor-220", "piezo-buzzer"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "cervena", type: "led-red", label: "červená LED" },
      { role: "zelena", type: "led-green", label: "zelená LED" },
      { role: "r1", type: "resistor-220", label: "rezistor" },
      { role: "r2", type: "resistor-220", label: "druhý rezistor" },
      { role: "bzucak", type: "piezo-buzzer", label: "bzučák" },
    ],
    connections: [
      {
        from: { role: "arduino", pin: "D8" },
        to: { role: "bzucak", pin: "+" },
        hint: "Nožičku bzučáku označenou + spoj s pinem 8.",
      },
      {
        from: { role: "bzucak", pin: "-" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku bzučáku označenou − spoj se zemí (GND).",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D12" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "cervena", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Červenou LED zapoj na pin 12. Rezistor patří do téže řady.",
      },
      {
        from: { role: "arduino", pin: "D10" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "zelena", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Zelenou LED zapoj na pin 10. Rezistor patří do téže řady.",
      },
    ],
  },

  wiringHints: [
    "Červená LED patří na pin 12, zelená na pin 10. Každá má svůj rezistor.",
    "Bzučák: + na pin 8, − na zem. Rezistor nepotřebuje.",
    "Arduino má tři piny GND a ty potřebuješ přesně tři. Je jedno, který drátek vede na který.",
  ],

  programGoal:
    "Třikrát blikni červenou (pin\u00a012) a pokaždé pípni. Pak rozsviť zelenou (pin\u00a010) s\u00a0vyšším tónem. Potom chvíli tma a ticho.",

  starterCode: `int cervena = 12;
int zelena = 10;
int bzucak = 8;

void setup() {
  pinMode(cervena, OUTPUT);
  pinMode(zelena, OUTPUT);
  pinMode(bzucak, OUTPUT);
}

void loop() {
  // ÚKOL 1: Smyčka for, která proběhne přesně třikrát. Uvnitř:
  //         červená svítí a bzučák hraje 440, počkej,
  //         červená zhasne a bzučák ztichne, počkej.
  // ÚKOL 2: Pod smyčkou zelená a vyšší tón 880, počkej.
  // ÚKOL 3: Zelenou zhasni, bzučák ztiš a počkej do dalšího startu.

}
`,

  codeHints: [
    "Smyčka, která proběhne třikrát: for (int i = 1; i <= 3; i++) { … }",
    "Dovnitř nejdřív svit a pípnutí: digitalWrite(cervena, HIGH); tone(bzucak, 440); delay(500);",
    "A pod to, pořád uvnitř, tma a ticho: digitalWrite(cervena, LOW); noTone(bzucak); delay(500);",
    "Až za smyčkou start: digitalWrite(zelena, HIGH); tone(bzucak, 880); delay(1500);",
    "Nakonec konec závodu: digitalWrite(zelena, LOW); noTone(bzucak); delay(2000);",
    `Zkus jiné tempo: 200${NBSP}ms místo 500 je start pro rychlé nohy.`,
  ],

  solution: `int cervena = 12;
int zelena = 10;
int bzucak = 8;

void setup() {
  pinMode(cervena, OUTPUT);
  pinMode(zelena, OUTPUT);
  pinMode(bzucak, OUTPUT);
}

void loop() {
  for (int i = 1; i <= 3; i++) {
    digitalWrite(cervena, HIGH);
    tone(bzucak, 440);
    delay(500);
    digitalWrite(cervena, LOW);
    noTone(bzucak);
    delay(500);
  }

  digitalWrite(zelena, HIGH);
  tone(bzucak, 880);
  delay(1500);
  digitalWrite(zelena, LOW);
  noTone(bzucak);
  delay(2000);
}
`,

  blocks: {
    starter: program({
      setup: [pinMode(12, "OUTPUT"), pinMode(10, "OUTPUT"), pinMode(8, "OUTPUT")],
    }),
    solution: program({
      setup: [pinMode(12, "OUTPUT"), pinMode(10, "OUTPUT"), pinMode(8, "OUTPUT")],
      loop: [
        repeat(1, 3, [
          digitalWrite(12, "HIGH"),
          tone(8, 440),
          wait(500),
          digitalWrite(12, "LOW"),
          noTone(8),
          wait(500),
        ]),
        digitalWrite(10, "HIGH"),
        tone(8, 880),
        wait(1500),
        digitalWrite(10, "LOW"),
        noTone(8),
        wait(2000),
      ],
    }),
    steps: [
      "Piny už jsou nastavené: červená je na pinu\u00a012, zelená na pinu\u00a010, bzučák na pinu\u00a08.",
      `Opakuj od 1 do 3: rozsviť červenou s tónem 440${NBSP}Hz a počkej, pak ji zhasni, ztiš bzučák a zase počkej.`,
      `Pod opakování dej start: rozsviť zelenou s tónem 880${NBSP}Hz a počkej.`,
      "Nakonec zelenou zhasni, bzučák ztiš a počkej do dalšího startu.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „opakuj od 1 do 3 nahoru“.",
      `Dovnitř opakování: „na pin 12 pošli HIGH“, „tón na pinu 8 440${NBSP}Hz“, „počkej 500${NBSP}ms“.`,
      `Pod ně, pořád dovnitř: „na pin 12 pošli LOW“, „ztiš pin 8“ a znovu „počkej 500${NBSP}ms“.`,
      `Až pod celé opakování: „na pin 10 pošli HIGH“, „tón na pinu 8 880${NBSP}Hz“, „počkej 1500${NBSP}ms“.`,
      `Úplně dolů: „na pin 10 pošli LOW“, „ztiš pin 8“, „počkej 2000${NBSP}ms“.`,
      `Zkus jiné tempo: 200${NBSP}ms místo 500 je start pro rychlé nohy.`,
    ],
  },

  /* Tempo i tóny si dítě volí samo, počítá se jen pořadí a počet. */
  checks: [
    {
      label: "Červená blikne přesně třikrát",
      iterations: 1,
      verify: (frames, ctx) => redBlinks(moments(frames, ctx)) === 3,
      hint:
        "Červená nebliká třikrát. Od i = 1 do i <= 3 jsou to tři kola, od nuly už čtyři. " +
        "A má uvnitř smyčky delay() po rozsvícení i po zhasnutí?",
      blockHint:
        "Červená nebliká třikrát. Od 1 do 3 jsou to tři kola, od 0 do 3 už čtyři. " +
        "A je uvnitř opakování „počkej“ po rozsvícení i po zhasnutí?",
    },
    {
      label: "Bzučák pípne s každou červenou",
      iterations: 1,
      verify: (frames, ctx) => {
        const list = countdown(moments(frames, ctx));
        return list.some((m) => m.red) && list.every((m) => m.red === m.hz > 0);
      },
      hint:
        "Pípnutí nesedí s červenou. Když se rozsvítí, patří k ní tone(bzucak, 440), a když zhasne, noTone(bzucak).",
      blockHint:
        "Pípnutí nesedí s červenou. Když se rozsvítí, patří k ní blok tónu, a když zhasne, „ztiš pin 8“.",
    },
    {
      label: "Pak naskočí zelená s vyšším tónem",
      iterations: 1,
      verify: (frames, ctx) => {
        const all = moments(frames, ctx);
        const beep = Math.max(0, ...countdown(all).map((m) => m.hz));
        const go = all.filter((m) => m.green);
        return (
          countdown(all).some((m) => m.red) &&
          go.length > 0 &&
          go.every((m) => !m.red) &&
          go[0]!.hz > beep
        );
      },
      hint:
        "Start ještě nesedí. Zelená má naskočit až po červených, s vyšším tónem než pípnutí a s delay() za sebou. " +
        "Je celý start až za koncem smyčky?",
      blockHint:
        "Start ještě nesedí. Zelená má naskočit až po červených, s vyšším tónem než pípnutí a s blokem „počkej“ pod sebou. " +
        "Je celý start až pod opakováním, ne uvnitř?",
    },
    {
      label: "Před dalším startem je tma a ticho",
      iterations: 2,
      verify: (frames, ctx) => {
        const all = moments(frames, ctx);
        const go = all.findIndex((m) => m.green);
        const after = go < 0 ? undefined : all.slice(go).find((m) => !m.green);
        return after !== undefined && !after.red && after.hz === 0;
      },
      hint:
        "Po startu má být chvíli klid. Zhasni zelenou, ztiš bzučák noTone(bzucak) a přidej delay(2000), ať se závodníci stihnou vrátit.",
      blockHint:
        "Po startu má být chvíli klid. Zhasni zelenou, bzučák ztiš a přidej „počkej“, ať se závodníci stihnou vrátit.",
    },
  ],
};
