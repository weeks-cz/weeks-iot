import { ledMaxBrightness, ledNeverOn, type Lesson } from "../../types";
import {
  analogRead,
  analogWrite,
  compare,
  ifElse,
  mapRange,
  num,
  pinMode,
  program,
  wait,
} from "@/features/blocks/program";

const NBSP = "\u00a0";

/**
 * Kurz 2, lekce 5 – chytrá lampička. Závěrečný projekt kurzu 2.
 *
 * Skládá kurz dohromady: tma rozhoduje, JESTLI lampička svítí (noční
 * světlo), knoflík určuje, JAK MOC (stmívač). Nová myšlenka: dva vstupy
 * naráz, každý s jinou rolí – jeden rozhoduje, druhý dává hodnotu.
 *
 * A v zapojení druhá nová věc: dva senzory potřebují napětí, ale Arduino
 * má jediný pin 5V. Napájení proto jde přes lištu + breadboardu, stejně
 * jako zem v semaforu jde přes lištu −. „Zapoj to za mě“ to umí: knoflík
 * dostane lištu +, senzor se k ní připojí, když je 5V už obsazený.
 *
 * Jde to předvést stejně jako noční světlo: zakryješ senzor a knoflíkem
 * si nastavíš, jak moc má lampička svítit. Proto je to finále a název
 * projektu na certifikátu kurzu 2.
 */
export const chytraLampicka: Lesson = {
  slug: "chytra-lampicka",
  order: 5,
  title: "Chytrá lampička",
  goal: "Postavíš lampičku, která se rozsvítí ve tmě a jejíž jas si nastavíš knoflíkem.",
  celebrate: {
    title: "svítí, když je tma.",
    line: "Lampička, která se sama rozsvítí ve tmě – a jak moc, si určíš knoflíkem.",
  },
  minutes: 30,
  legacyTaskId: "beginner-and-or",

  brief: [
    "Závěrečný projekt. Postavíš lampičku k posteli: ve tmě se rozsvítí sama a knoflíkem si nastavíš, jak moc.",
    "Potřebuješ dva vstupy naráz. Fotorezistor na A0 rozhodne, JESTLI svítit. Knoflík na A1 určí, JAK MOC. Obojí už znáš – teď to poprvé spojíš.",
    "Pozor na napájení: oba senzory potřebují 5V, ale Arduino má jen jeden takový pin. Napětí proto rozvedeš lištou + na breadboardu – stejně jako se u semaforu rozváděla zem lištou −.",
    "Až to bude hotové, stáhni „Světlo v místnosti“ do tmy a posouvej „Otočení“. Lampička svítí jen ve tmě, a tak jasně, jak chceš.",
  ],

  concept: {
    title: "Dva vstupy, dvě role",
    body:
      "analogRead(A0) a analogRead(A1) jsou dvě různá čísla ze dvou senzorů. Jedno se ptá if: " +
      "je tma? Druhé teprve uvnitř if řídí jas přes map(). Program tak nejdřív rozhodne a pak " +
      "nastaví. Ve světle pošli do LED nulu, ať zhasne.",
  },

  palette: ["breadboard-half", "photoresistor", "potentiometer", "led-red", "resistor-220"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "senzor", type: "photoresistor", label: "fotorezistor" },
      { role: "knoflik", type: "potentiometer", label: "potenciometr" },
      { role: "led", type: "led-red", label: "červená LED" },
      { role: "odpor", type: "resistor-220", label: "rezistor" },
    ],
    /* Knoflík jde první: je na desce, takže „Zapoj za mě“ mu dá lištu +
       a tu připojí k 5V. Senzor (modul mimo desku) pak najde 5V obsazený
       a připojí se k liště. Obráceně by 5V zabral senzor a knoflík by
       připojil lištu k jeho VCC – taky funkční, ale méně jako na táboře. */
    connections: [
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "knoflik", pin: "terminal-b" },
        hint:
          "VCC knoflíku spoj s lištou + na breadboardu a lištu s 5V. Z lišty si pak napětí vezme i senzor.",
      },
      {
        from: { role: "knoflik", pin: "terminal-a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "GND knoflíku spoj se zemí – třeba přes lištu −.",
      },
      {
        from: { role: "knoflik", pin: "signal" },
        to: { role: "arduino", pin: "A1" },
        hint: "Prostřední nožičku SIG veď na A1. A0 patří senzoru.",
      },
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "senzor", pin: "vcc" },
        hint:
          "VCC senzoru potřebuje taky 5V. Pin 5V už je zabraný, tak ho spoj s lištou +, kam 5V vede.",
      },
      {
        from: { role: "senzor", pin: "gnd" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "GND senzoru spoj se zemí.",
      },
      {
        from: { role: "senzor", pin: "aout" },
        to: { role: "arduino", pin: "A0" },
        hint: "Výstup AO senzoru veď na A0.",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D9" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "led", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "LED zapoj na pin 9 přes rezistor – pin 9 umí plynulý jas.",
      },
    ],
  },

  wiringHints: [
    "Arduino má jediný pin 5V. Spoj ho s lištou + na breadboardu a oba senzory napájej z lišty.",
    "Knoflík: VCC na lištu +, GND na zem, SIG na A1.",
    "Fotorezistor: VCC na lištu +, GND na zem, AO na A0.",
    "LED na pin 9 přes rezistor, kratší nožička na zem.",
  ],

  programGoal:
    "Chytrá lampička: ve tmě (A0) svítí LED na pinu 9 tak jasně, jak určí knoflík na A1. Ve světle nesvítí.",

  starterCode: `int senzor = A0;
int knoflik = A1;
int led = 9;

// Od jaké hodnoty je tma?
int hranice = 400;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  // ÚKOL 1: Když je analogRead(senzor) MENŠÍ než hranice (tma):
  //         jas spočítej z knoflíku přes map() a pošli ho do LED (analogWrite).
  // ÚKOL 2: Jinak (světlo) pošli do LED nulu.
  // Nakonec delay(100).

}
`,

  codeHints: [
    "Rozhodni podle senzoru: if (analogRead(senzor) < hranice) { … } else { … }",
    "Ve tmě: int jas = map(analogRead(knoflik), 0, 1023, 0, 255); a pak analogWrite(led, jas);",
    "Ve světle: analogWrite(led, 0); – jinak by LED zůstala svítit z minula.",
    "Hranici si uprav podle toho, jak tmavo chceš mít, než se lampička rozsvítí.",
    "Bonus: v šeru ať svítí slabě, v úplné tmě naplno. Zkus jas spočítat i ze senzoru.",
  ],

  solution: `int senzor = A0;
int knoflik = A1;
int led = 9;
int hranice = 400;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  if (analogRead(senzor) < hranice) {
    int jas = map(analogRead(knoflik), 0, 1023, 0, 255);
    analogWrite(led, jas);
  } else {
    analogWrite(led, 0);
  }

  delay(100);
}
`,

  blocks: {
    starter: program({ setup: [pinMode(9, "OUTPUT")] }),
    solution: program({
      setup: [pinMode(9, "OUTPUT")],
      loop: [
        ifElse(
          compare(analogRead("A0"), "<", num(400)),
          [analogWrite(9, mapRange(analogRead("A1"), 0, 1023, 0, 255))],
          [analogWrite(9, num(0))],
        ),
        wait(100),
      ],
    }),
    steps: [
      "Když je na A0 méně než 400 (tma), nastav jas LED na pinu 9 podle knoflíku na A1.",
      "Jinak (světlo) nastav jas na nulu.",
      "Na konci chvilku počkej.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ s porovnáním „přečti analogový pin A0“ < 400.",
      "Do „udělej“ dej „jas pinu 9 na“ a do okénka přepočet z „přečti analogový pin A1“.",
      "Do „jinak“ dej „jas pinu 9 na“ s číslem 0.",
      `Pod to „počkej 100${NBSP}ms“.`,
    ],
  },

  checks: [
    {
      label: "Světlo: lampička nesvítí",
      iterations: 3,
      /* A0 = pin 14 (senzor), A1 = pin 15 (knoflík). */
      pinInputs: { 14: 900, 15: 1023 },
      verify: (frames, ctx) => ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Ve světle má lampička zhasnout, i když je knoflík naplno. Ptáš se na senzor (A0) " +
        "MENŠÍ než hranice a ve větvi else posíláš analogWrite(led, 0)?",
      blockHint:
        "Ve světle má lampička zhasnout, i když je knoflík naplno. Porovnáváš A0 menší než (<) hranice a máš v části „jinak“ jas 0?",
    },
    {
      label: "Tma a knoflík naplno: svítí naplno",
      iterations: 3,
      pinInputs: { 14: 100, 15: 1023 },
      verify: (frames, ctx) => ledMaxBrightness(frames, ctx.comp("led")) >= 250,
      hint:
        "Ve tmě s knoflíkem naplno má lampička svítit naplno. Čteš knoflík z A1 a přepočítáváš ho " +
        "na 0 až 255?",
      blockHint:
        "Ve tmě s knoflíkem naplno má lampička svítit naplno. Je v „udělej“ jas z přepočtu „přečti analogový pin A1“ na 0 až 255?",
    },
    {
      label: "Tma a knoflík napůl: svítí napůl",
      iterations: 3,
      pinInputs: { 14: 100, 15: 512 },
      verify: (frames, ctx) => {
        const level = ledMaxBrightness(frames, ctx.comp("led"));
        return level >= 64 && level <= 192;
      },
      hint:
        "Ve tmě s knoflíkem napůl má lampička svítit napůl. Posíláš jas přes analogWrite " +
        "(ne digitalWrite) a bereš ho z knoflíku, ne ze senzoru?",
      blockHint:
        "Ve tmě s knoflíkem napůl má lampička svítit napůl. Je jas z knoflíku (A1), ne ze senzoru (A0)?",
    },
    {
      label: "Senzory na obvodu: ve tmě svítí podle knoflíku",
      iterations: 3,
      /* Hodnoty jdou přes obvod. Nenapájený knoflík čte nulu a LED zůstane
         tmavá – tenhle bod tak hlídá napájení knoflíku z lišty +. */
      sensors: { senzor: 100, knoflik: 1023 },
      verify: (frames, ctx) => ledMaxBrightness(frames, ctx.comp("led")) >= 250,
      hint:
        `Knoflík na obvodu nic neposílá. Má jeho VCC napětí z lišty +, která vede na 5${NBSP}V? ` +
        "A vede SIG na A1?",
    },
    {
      label: "Senzory na obvodu: na světle zhasne",
      iterations: 3,
      /* Nenapájený fotorezistor čte nulu = tma a LED by svítila. Tenhle
         bod tak hlídá napájení senzoru – druhý konec lišty +. */
      sensors: { senzor: 900, knoflik: 1023 },
      verify: (frames, ctx) => ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Na světle lampička pořád svítí. Má fotorezistor napětí – vede jeho VCC na lištu + " +
        "a GND na zem? A je AO na A0?",
    },
  ],
};
