import { ledEverOn, ledNeverOn, type CheckContext, type Lesson } from "../../types";
import type { SimulationFrame } from "@/features/circuit/simulate";
import {
  analogRead,
  compare,
  digitalWrite,
  ifElse,
  num,
  pinMode,
  program,
  wait,
} from "@/features/blocks/program";

/** Které LED mají svítit: role → svítí? Ostatní z trojice nesmí. */
function lit(expected: Record<"zelena" | "zluta" | "cervena", boolean>) {
  return (frames: SimulationFrame[], ctx: CheckContext): boolean =>
    (Object.keys(expected) as Array<keyof typeof expected>).every((role) =>
      expected[role] ? ledEverOn(frames, ctx.comp(role)) : ledNeverOn(frames, ctx.comp(role)),
    );
}

/**
 * Kurz 2, lekce 2 – ukazatel hladiny.
 *
 * Tři LED nad sebou jako sloupec na zesilovači: čím víc otočíš knoflíkem,
 * tím víc jich svítí. Nová myšlenka: víc hranic za sebou. V nočním světle
 * byla hranice jedna a odpověď ano/ne; tady každá LED má svou hranici
 * a rozhoduje se třikrát nezávisle.
 *
 * Kontroly stojí na čtyřech polohách knoflíku (0, 380, 640, 1023), které
 * leží bezpečně mezi hranicemi ze zadání (250, 500, 750). Dítě si hranice
 * smí posunout o kus a projde to.
 */
export const ukazatelHladiny: Lesson = {
  slug: "ukazatel-hladiny",
  order: 2,
  title: "Ukazatel hladiny",
  goal: "Naučíš se rozhodovat podle víc hranic naráz – každá LED má svou.",
  celebrate: {
    title: "ukazuje.",
    line: "Sloupec ze tří LED, který roste s otočením knoflíku – jako ukazatel na zesilovači.",
  },
  minutes: 25,
  legacyTaskId: "advanced-distance-bar",

  brief: [
    "Znáš ty sloupečky na reproduktoru nebo v nabíječce? Čím víc, tím víc čárek svítí. Jeden takový si postavíš.",
    "Tři LED: zelená, žlutá, červená. Knoflík dole – nesvítí nic. Kousek otočený – zelená. Přes půlku – zelená a žlutá. Skoro naplno – všechny tři.",
    "Až to bude hotové, posouvej jezdec „Otočení“ a sleduj, jak sloupec roste a klesá.",
  ],

  concept: {
    title: "Každá LED má svou hranici",
    body:
      "V nočním světle stačila jedna otázka: je tma? Tady jsou otázky tři a každá se ptá na jiné číslo. " +
      "Zelená: je hodnota větší než 250? Žlutá: větší než 500? Červená: větší než 750? " +
      "Otázky jsou na sobě nezávislé, a proto můžou svítit dvě nebo tři LED naráz.",
  },

  palette: [
    "breadboard-half",
    "potentiometer",
    "led-green",
    "led-yellow",
    "led-red",
    "resistor-220",
  ],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "knoflik", type: "potentiometer", label: "potenciometr" },
      { role: "zelena", type: "led-green", label: "zelená LED" },
      { role: "zluta", type: "led-yellow", label: "žlutá LED" },
      { role: "cervena", type: "led-red", label: "červená LED" },
      { role: "r1", type: "resistor-220", label: "rezistor" },
      { role: "r2", type: "resistor-220", label: "druhý rezistor" },
      { role: "r3", type: "resistor-220", label: "třetí rezistor" },
    ],
    connections: [
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "knoflik", pin: "terminal-b" },
        hint: "Nožičku knoflíku s popiskem VCC spoj s 5V.",
      },
      {
        from: { role: "knoflik", pin: "terminal-a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku s popiskem GND spoj se zemí.",
      },
      {
        from: { role: "knoflik", pin: "signal" },
        to: { role: "arduino", pin: "A0" },
        hint: "Prostřední nožičku SIG veď na A0 – jako u stmívače.",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D2" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "zelena", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Zelenou LED zapoj na pin 2. Rezistor patří do téže řady.",
      },
      {
        from: { role: "arduino", pin: "D3" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "zluta", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Žlutou LED zapoj na pin 3. Rezistor patří do téže řady.",
      },
      {
        from: { role: "arduino", pin: "D4" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "cervena", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Červenou LED zapoj na pin 4. Rezistor patří do téže řady.",
      },
    ],
  },

  wiringHints: [
    "Knoflík zapoj jako u stmívače: VCC na 5V, GND na GND, SIG na A0.",
    "Každá LED má svůj pin: zelená 2, žlutá 3, červená 4.",
    "Zem se sdílí přes lištu −, jako u semaforu. Rezistor má každá LED svůj.",
  ],

  programGoal:
    "Ukazatel hladiny: zelená svítí od 250, žlutá od 500 a červená od 750 – podle knoflíku na A0.",

  starterCode: `int knoflik = A0;
int zelena = 2;
int zluta = 3;
int cervena = 4;

void setup() {
  pinMode(zelena, OUTPUT);
  pinMode(zluta, OUTPUT);
  pinMode(cervena, OUTPUT);
}

void loop() {
  int hodnota = analogRead(knoflik);

  // ÚKOL 1: Zelená svítí, když je hodnota větší než 250. Jinak zhasne.
  // ÚKOL 2: Žlutá svítí od 500.
  // ÚKOL 3: Červená svítí od 750.
  // Na konci přidej delay(100).

}
`,

  codeHints: [
    "Pro zelenou: if (hodnota > 250) { digitalWrite(zelena, HIGH); } else { digitalWrite(zelena, LOW); }",
    "Žlutá a červená vypadají stejně, jen mají jiný pin a jiné číslo.",
    "Nepoužívej else if: každá LED se ptá sama za sebe, jinak by svítila vždycky jen jedna.",
    "Zkus přidat čtvrtou úroveň: při 1000 a víc ať všechny tři blikají.",
  ],

  solution: `int knoflik = A0;
int zelena = 2;
int zluta = 3;
int cervena = 4;

void setup() {
  pinMode(zelena, OUTPUT);
  pinMode(zluta, OUTPUT);
  pinMode(cervena, OUTPUT);
}

void loop() {
  int hodnota = analogRead(knoflik);

  if (hodnota > 250) {
    digitalWrite(zelena, HIGH);
  } else {
    digitalWrite(zelena, LOW);
  }

  if (hodnota > 500) {
    digitalWrite(zluta, HIGH);
  } else {
    digitalWrite(zluta, LOW);
  }

  if (hodnota > 750) {
    digitalWrite(cervena, HIGH);
  } else {
    digitalWrite(cervena, LOW);
  }

  delay(100);
}
`,

  blocks: {
    starter: program({
      setup: [pinMode(2, "OUTPUT"), pinMode(3, "OUTPUT"), pinMode(4, "OUTPUT")],
    }),
    solution: program({
      setup: [pinMode(2, "OUTPUT"), pinMode(3, "OUTPUT"), pinMode(4, "OUTPUT")],
      loop: [
        ifElse(
          compare(analogRead("A0"), ">", num(250)),
          [digitalWrite(2, "HIGH")],
          [digitalWrite(2, "LOW")],
        ),
        ifElse(
          compare(analogRead("A0"), ">", num(500)),
          [digitalWrite(3, "HIGH")],
          [digitalWrite(3, "LOW")],
        ),
        ifElse(
          compare(analogRead("A0"), ">", num(750)),
          [digitalWrite(4, "HIGH")],
          [digitalWrite(4, "LOW")],
        ),
        wait(100),
      ],
    }),
    steps: [
      "Piny už jsou nastavené: zelená je na pinu 2, žlutá na 3, červená na 4.",
      "Zelená svítí, když je knoflík na A0 víc než 250. Jinak zhasne.",
      "Totéž pro žlutou od 500 a pro červenou od 750.",
      "Na konci chvilku počkej.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ s porovnáním „přečti analogový pin A0“ > 250.",
      "Do „udělej“ rozsviť pin 2, do „jinak“ ho zhasni.",
      "Pod to dej ještě dva takové bloky: pin 3 s číslem 500 a pin 4 s číslem 750.",
      "Každá LED má svůj vlastní blok „když“. Kdyby byly v sobě, svítila by vždycky jen jedna.",
    ],
  },

  checks: [
    {
      label: "Knoflík na nule: nesvítí nic",
      iterations: 3,
      /* A0 je na Uno pin číslo 14. */
      pinInputs: { 14: 0 },
      verify: lit({ zelena: false, zluta: false, cervena: false }),
      hint: "Knoflík je na nule, a některá LED přesto svítí. Má každá LED větev else, která ji zhasne?",
      blockHint:
        "Knoflík je na nule, a některá LED přesto svítí. Má každý blok „když“ v části „jinak“ zhasnutí?",
    },
    {
      label: "Kousek otočený: svítí jen zelená",
      iterations: 3,
      pinInputs: { 14: 380 },
      verify: lit({ zelena: true, zluta: false, cervena: false }),
      hint:
        "Při malém otočení má svítit jen zelená (pin 2). Zkontroluj, že se zelená ptá na 250 " +
        "a ostatní na větší čísla.",
      blockHint:
        "Při malém otočení má svítit jen zelená (pin 2). Zkontroluj, že se zelená ptá na 250 a ostatní na větší čísla.",
    },
    {
      label: "Přes půlku: zelená a žlutá",
      iterations: 3,
      pinInputs: { 14: 640 },
      verify: lit({ zelena: true, zluta: true, cervena: false }),
      hint:
        "Přes půlku mají svítit zelená a žlutá, červená ještě ne. Nemáš else if? " +
        "Ten by po zelené už žlutou nezkoušel.",
      blockHint:
        "Přes půlku mají svítit zelená a žlutá, červená ještě ne. Je každá LED ve vlastním bloku „když“, ne jeden v druhém?",
    },
    {
      label: "Naplno: svítí všechny tři",
      iterations: 3,
      pinInputs: { 14: 1023 },
      verify: lit({ zelena: true, zluta: true, cervena: true }),
      hint: "Knoflík je naplno, ale nesvítí všechny tři. Rozsvěcí červenou (pin 4) od 750?",
      blockHint: "Knoflík je naplno, ale nesvítí všechny tři. Rozsvěcí blok s číslem 750 pin 4?",
    },
    {
      label: "Knoflík na obvodu: naplno rozsvítí celý sloupec",
      iterations: 3,
      sensors: { knoflik: 1023 },
      verify: lit({ zelena: true, zluta: true, cervena: true }),
      hint:
        "Knoflík na obvodu nic neposílá, nebo některá LED není zapojená. Je VCC na 5\u00a0V, " +
        "GND na zemi, SIG na A0 a každá LED na svém pinu přes rezistor?",
    },
  ],
};
