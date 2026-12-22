import {
  buzzerSounded,
  ledNeverOn,
  ledPausesBetweenChanges,
  type Lesson,
} from "../../types";
import {
  analogRead,
  compare,
  digitalWrite,
  ifElse,
  noTone,
  num,
  pinMode,
  program,
  tone,
  wait,
} from "@/features/blocks/program";

const NBSP = "\u00a0";

/**
 * Kurz 2, lekce 4 – alarm na krabičku.
 *
 * Fotorezistor leží v zavřené krabičce, kde je tma. Kdo ji otevře, pustí
 * dovnitř světlo – a alarm bliká a pípá. Nová myšlenka: podmínka nespouští
 * jeden příkaz, ale celou posloupnost s časováním (bliknout, pípnout,
 * počkat, zhasnout, ztichnout, počkat). Staví na blikání z kurzu 1
 * a na nočním světle, jen obráceně: poplach je ve SVĚTLE.
 *
 * Paměť („alarm drží, i když krabičku zase zavřeš“) schválně chybí –
 * v blocích nejsou proměnné. V kódu je to rozšíření v nápovědách.
 */
export const alarm: Lesson = {
  slug: "alarm",
  order: 4,
  title: "Alarm na krabičku",
  goal: "Naučíš se, že podmínka může spustit celou posloupnost kroků s časováním.",
  celebrate: {
    title: "hlídá.",
    line: "Krabička, která začne blikat a pípat, jakmile ji někdo otevře.",
  },
  minutes: 25,
  legacyTaskId: "advanced-door-alarm",

  brief: [
    "Máš krabičku s pokladem a nechceš, aby do ní někdo lezl. Postavíš alarm.",
    "Fotorezistor dáš dovnitř krabičky. Když je zavřená, je v ní tma. Když ji někdo otevře, dovnitř pronikne světlo – a alarm začne blikat červenou LED a pípat.",
    "Až to bude hotové, posuň jezdec „Světlo v místnosti“ doprava, jako by se krabička otevřela.",
  ],

  concept: {
    title: "Podmínka spouští posloupnost",
    body:
      "Uvnitř if nemusí být jeden příkaz. Může tam být celé blikání: rozsviť a pípni, počkej, " +
      "zhasni a ztiš, počkej. Arduino ho projde pokaždé, když loop dojde k if a podmínka platí. " +
      "Dokud je krabička otevřená, alarm se tak opakuje dokola.",
  },

  palette: ["breadboard-half", "photoresistor", "piezo-buzzer", "led-red", "resistor-220"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "senzor", type: "photoresistor", label: "fotorezistor" },
      { role: "bzucak", type: "piezo-buzzer", label: "bzučák" },
      { role: "led", type: "led-red", label: "červená LED" },
      { role: "odpor", type: "resistor-220", label: "rezistor" },
    ],
    connections: [
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "senzor", pin: "vcc" },
        hint: "VCC senzoru spoj s 5V.",
      },
      {
        from: { role: "senzor", pin: "gnd" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "GND senzoru spoj se zemí.",
      },
      {
        from: { role: "senzor", pin: "aout" },
        to: { role: "arduino", pin: "A0" },
        hint: "Výstup AO veď na A0 – jako u nočního světla.",
      },
      {
        from: { role: "arduino", pin: "D8" },
        to: { role: "bzucak", pin: "+" },
        hint: "Nožičku bzučáku + spoj s pinem 8.",
      },
      {
        from: { role: "bzucak", pin: "-" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku bzučáku − spoj se zemí.",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D12" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "led", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "LED zapoj na pin 12 přes rezistor.",
      },
    ],
  },

  wiringHints: [
    "Senzor jako u nočního světla: VCC na 5V, GND na GND, AO na A0.",
    "Bzučák: + na pin 8, − na zem.",
    "LED na pin 12 přes rezistor, kratší nožička na zem. Zem můžeš sdílet přes lištu −.",
  ],

  programGoal:
    "Alarm: když je na A0 světlo (krabička otevřená), LED na pinu 12 bliká a bzučák na pinu 8 pípá. Ve tmě je klid.",

  starterCode: `int senzor = A0;
int bzucak = 8;
int led = 12;

// Od jaké hodnoty je krabička otevřená?
int hranice = 500;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(led, OUTPUT);
}

void loop() {
  // ÚKOL 1: Když je analogRead(senzor) VĚTŠÍ než hranice (světlo):
  //   rozsviť LED a pusť tón, počkej, zhasni LED a ztiš tón, počkej.
  // ÚKOL 2: Jinak (tma) ať LED nesvítí a bzučák mlčí.

}
`,

  codeHints: [
    "Podmínka: if (analogRead(senzor) > hranice) { … } else { … }",
    "Uvnitř: digitalWrite(led, HIGH); tone(bzucak, 1000); delay(200);",
    "A pak: digitalWrite(led, LOW); noTone(bzucak); delay(200);",
    "Do else patří digitalWrite(led, LOW); a noTone(bzucak); – jinak by alarm dozníval i po zavření.",
    "Bonus: přidej proměnnou bool poplach = false; a nastav ji na true, když se krabička otevře. Pak bude alarm houkat, i když ji zase zavřeš.",
  ],

  solution: `int senzor = A0;
int bzucak = 8;
int led = 12;
int hranice = 500;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(led, OUTPUT);
}

void loop() {
  if (analogRead(senzor) > hranice) {
    digitalWrite(led, HIGH);
    tone(bzucak, 1000);
    delay(200);
    digitalWrite(led, LOW);
    noTone(bzucak);
    delay(200);
  } else {
    digitalWrite(led, LOW);
    noTone(bzucak);
  }
}
`,

  blocks: {
    starter: program({ setup: [pinMode(8, "OUTPUT"), pinMode(12, "OUTPUT")] }),
    solution: program({
      setup: [pinMode(8, "OUTPUT"), pinMode(12, "OUTPUT")],
      loop: [
        ifElse(
          compare(analogRead("A0"), ">", num(500)),
          [
            digitalWrite(12, "HIGH"),
            tone(8, 1000),
            wait(200),
            digitalWrite(12, "LOW"),
            noTone(8),
            wait(200),
          ],
          [digitalWrite(12, "LOW"), noTone(8)],
        ),
      ],
    }),
    steps: [
      "Piny už jsou nastavené: bzučák je na pinu 8, LED na pinu 12.",
      "Když je na A0 víc než 500 (světlo), rozsviť LED, pusť tón a chvíli počkej. Pak LED zhasni, bzučák ztiš a zase počkej.",
      "Jinak (tma) LED zhasni a bzučák ztiš.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ s porovnáním „přečti analogový pin A0“ > 500.",
      `Do „udělej“ dej pod sebe: rozsviť pin 12, „tón na pinu 8 1000${NBSP}Hz“, „počkej 200${NBSP}ms“.`,
      `Pod ně: zhasni pin 12, „ztiš pin 8“ a znovu „počkej 200${NBSP}ms“.`,
      "Do „jinak“ dej zhasnutí pinu 12 a „ztiš pin 8“.",
    ],
  },

  checks: [
    {
      label: "Zavřená krabička: klid",
      iterations: 3,
      /* A0 je na Uno pin číslo 14. Malá hodnota = tma = zavřeno. */
      pinInputs: { 14: 100 },
      verify: (frames, ctx) => !buzzerSounded(frames) && ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Ve tmě (zavřená krabička) má být klid, ale něco bliká nebo pípá. Porovnáváš VĚTŠÍ než " +
        "hranice? A máš ve větvi else noTone a zhasnutí LED?",
      blockHint:
        "Ve tmě (zavřená krabička) má být klid, ale něco bliká nebo pípá. Porovnáváš větší než (>) hranice? A máš v části „jinak“ ztišení a zhasnutí?",
    },
    {
      label: "Otevřená krabička: bzučák pípá",
      iterations: 3,
      pinInputs: { 14: 900 },
      verify: (frames) => buzzerSounded(frames),
      hint: "Krabička je otevřená, ale bzučák mlčí. Máš uvnitř if tone(bzucak, 1000)?",
      blockHint: "Krabička je otevřená, ale bzučák mlčí. Máš v „udělej“ blok „tón na pinu 8“?",
    },
    {
      label: "Otevřená krabička: LED bliká",
      iterations: 3,
      pinInputs: { 14: 900 },
      verify: (frames, ctx) => ledPausesBetweenChanges(frames, ctx.comp("led")),
      hint:
        "LED při otevření jen svítí, nebo bliká moc rychle. Za rozsvícením i za zhasnutím " +
        "potřebuje delay(200).",
      blockHint:
        "LED při otevření jen svítí, nebo bliká moc rychle. Za rozsvícením i za zhasnutím potřebuje „počkej“.",
    },
    {
      label: "Senzor na obvodu: otevření spustí alarm",
      iterations: 3,
      sensors: { senzor: 900 },
      verify: (frames) => buzzerSounded(frames),
      hint:
        `Fotorezistor nebo bzučák na obvodu nejsou zapojené. Je VCC senzoru na 5${NBSP}V, GND na zemi, ` +
        "AO na A0 a bzučák + na pinu 8, − na zemi?",
    },
  ],
};
