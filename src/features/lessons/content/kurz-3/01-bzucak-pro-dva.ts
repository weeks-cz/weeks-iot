import { buzzerMaxFrequency, buzzerSilentAtEnd, buzzerSounded, type Lesson } from "../../types";
import {
  compare,
  digitalRead,
  ifElse,
  level,
  noTone,
  pinMode,
  program,
  tone,
} from "@/features/blocks/program";

/** Nezlomitelná mezera mezi číslem a jednotkou („262 Hz“ se nesmí rozdělit). */
const NBSP = "\u00a0";

/** Kontrola pouští hluboký tón hráče 1 do téhle výšky a vysoký tón hráče 2 od téhle. */
const LOW_MAX = 500;
const HIGH_MIN = 600;

/**
 * Kurz 3, lekce 1 – bzučák pro dva.
 *
 * Kurz 3 jsou hry. Tahle první navazuje na „Zvuk na stisk“ z kurzu 1:
 * tam bylo jedno tlačítko a dvě odpovědi (hraje / ticho), tady jsou
 * tlačítka dvě a odpovědi tři. Nová je jediná věc: do „jinak“ se dá
 * položit DALŠÍ otázka. V ukazateli hladiny (kurz 2) musely být otázky
 * každá zvlášť; tady je to naopak a děti to má překvapit – dvě samostatná
 * „když … jinak“ si bzučák navzájem ztiší.
 *
 * Schválně bez 5V, potenciometru i LED: tři země vystačí s piny Arduina
 * a celá lekce jde prstem na telefonu.
 *
 * ── Co kontrola neumí ──────────────────────────────────────────────────────
 * Kdo zmáčkl dřív – lekce to dítěti neslibuje.
 *
 * Chybějící poslední „ztiš“ pozná bod „Po puštění zase ticho“ (`release`).
 * Živý náhled ne: po každém stisku i puštění začíná znovu, takže v něm
 * bzučák ztichne sám. Nápověda bodu to proto dítěti říká.
 */
export const bzucakProDva: Lesson = {
  slug: "bzucak-pro-dva",
  order: 1,
  title: "Bzučák pro dva",
  goal: "Naučíš se položit druhou otázku, když na první přijde „ne“.",
  celebrate: {
    title: "čeká na hráče.",
    line: "Dvě tlačítka, dva tóny – a hned slyšíš, kdo se hlásí.",
  },
  minutes: 25,
  legacyTaskId: "beginner-buzzer-button",

  brief: [
    "Postavíš bzučák na kvíz pro dva. Každý hráč má svoje tlačítko a svůj tón, takže i se zavřenýma očima poznáš, kdo se hlásí.",
    "Jedno tlačítko s bzučákem už umíš. Teď se Arduino ptá dvakrát: Drží hráč\u00a01? Když ne, drží hráč\u00a02? A když nedrží nikdo, je ticho.",
    "Až to bude hotové, podrž jedno tlačítko a pak druhé. Potom vymysli otázku a vyzvi kamaráda.",
  ],

  concept: {
    title: "Do „jinak“ se vejde další otázka",
    body:
      "Na hráče\u00a02 se Arduino zeptá, jen když hráč\u00a01 nedrží. A teprve když nedrží nikdo, bzučák ztiší. " +
      "Kdyby otázky stály pod sebou každá zvlášť, druhá by tón hráče\u00a01 hned zase vypnula. " +
      "Když drží oba, hraje tón toho, na koho se program ptá dřív.",
  },

  palette: ["breadboard-half", "piezo-buzzer", "pushbutton"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "bzucak", type: "piezo-buzzer", label: "bzučák" },
      { role: "hrac1", type: "pushbutton", label: "tlačítko hráče 1" },
      { role: "hrac2", type: "pushbutton", label: "tlačítko hráče 2" },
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
      {
        from: { role: "arduino", pin: "D7" },
        to: { role: "hrac1", pin: "1a" },
        hint: "Tlačítko hráče 1: jednu stranu spoj s pinem 7.",
      },
      {
        from: { role: "hrac1", pin: "2a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Tlačítko hráče 1: druhou stranu spoj se zemí (GND).",
      },
      {
        from: { role: "arduino", pin: "D4" },
        to: { role: "hrac2", pin: "1a" },
        hint: "Tlačítko hráče 2: jednu stranu spoj s pinem 4.",
      },
      {
        from: { role: "hrac2", pin: "2a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Tlačítko hráče 2: druhou stranu spoj se zemí (GND).",
      },
    ],
  },

  wiringHints: [
    "Obě tlačítka dej přes prostřední drážku desky, ať má každá strana svůj sloupec.",
    "Bzučák jako u zvuku na stisk: + na pin 8, − na zem. Rezistor nepotřebuje.",
    "Hráč 1 má pin 7, hráč 2 pin 4. Druhá strana každého tlačítka jde na zem.",
    "Arduino má tři piny GND a ty potřebuješ přesně tři. Je jedno, který drátek vede na který.",
  ],

  programGoal:
    "Drží hráč\u00a01 (pin\u00a07): hluboký tón. Drží hráč\u00a02 (pin\u00a04): vysoký tón. Nedrží nikdo: ticho.",

  starterCode: `int bzucak = 8;
int hrac1 = 7;
int hrac2 = 4;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(hrac1, INPUT_PULLUP);
  pinMode(hrac2, INPUT_PULLUP);
}

void loop() {
  // Zmáčknuté tlačítko čte LOW.
  // ÚKOL 1: Drží hráč 1? Hraj hluboký tón 262.
  // ÚKOL 2: Jinak – drží hráč 2? Hraj vysoký tón 880.
  // ÚKOL 3: Jinak bzučák ztiš.

}
`,

  codeHints: [
    "Začni hráčem 1: if (digitalRead(hrac1) == LOW) { … }",
    "Dovnitř patří jeho hluboký tón: tone(bzucak, 262);",
    "Pokračuj druhou otázkou: else if (digitalRead(hrac2) == LOW) { tone(bzucak, 880); }",
    "Nakonec else { noTone(bzucak); } – skutečný bzučák by jinak hrál i po puštění.",
    `Zkus jiné tóny: hráč 1 nejvýš ${LOW_MAX}${NBSP}Hz, hráč 2 aspoň ${HIGH_MIN}${NBSP}Hz.`,
  ],

  solution: `int bzucak = 8;
int hrac1 = 7;
int hrac2 = 4;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(hrac1, INPUT_PULLUP);
  pinMode(hrac2, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(hrac1) == LOW) {
    tone(bzucak, 262);
  } else if (digitalRead(hrac2) == LOW) {
    tone(bzucak, 880);
  } else {
    noTone(bzucak);
  }
}
`,

  blocks: {
    starter: program({
      setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP"), pinMode(4, "INPUT_PULLUP")],
    }),
    solution: program({
      setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP"), pinMode(4, "INPUT_PULLUP")],
      loop: [
        ifElse(
          compare(digitalRead(7), "==", level("LOW")),
          [tone(8, 262)],
          [ifElse(compare(digitalRead(4), "==", level("LOW")), [tone(8, 880)], [noTone(8)])],
        ),
      ],
    }),
    steps: [
      "Piny už jsou nastavené: bzučák je na pinu\u00a08, hráč\u00a01 na pinu\u00a07 a hráč\u00a02 na pinu\u00a04.",
      `Když hráč\u00a01 drží tlačítko (pin\u00a07 je LOW), pusť hluboký tón 262${NBSP}Hz.`,
      `Jinak se zeptej na hráče\u00a02 (pin\u00a04). Když drží on, pusť vysoký tón 880${NBSP}Hz.`,
      "Jinak bzučák ztiš.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ a do okénka porovnání „přečti pin 7“ = LOW.",
      `Do „udělej“ dej blok tónu na pinu 8 a nastav v něm 262${NBSP}Hz.`,
      `Do „jinak“ vlož druhé „když … udělej … jinak“. V něm se ptej na pin 4 a tón nastav na 880${NBSP}Hz.`,
      "Do posledního „jinak“ dej „ztiš pin 8“ – skutečný bzučák by jinak hrál i po puštění.",
      `Zkus jiné tóny: hráč 1 nejvýš ${LOW_MAX}${NBSP}Hz, hráč 2 aspoň ${HIGH_MIN}${NBSP}Hz.`,
    ],
  },

  /* Kontroly MAČKAJÍ skutečná tlačítka v obvodu (pressed), nevnucují pinům
     hodnotu – jako u lekce 3 a 6. Projde i obrácené pořadí otázek. */
  checks: [
    {
      label: "Nikdo nedrží: ticho",
      iterations: 3,
      pressed: [],
      verify: (frames) => !buzzerSounded(frames),
      hint:
        "Bzučák hraje, i když nikdo nedrží. Ptáš se na LOW? Zmáčknuté tlačítko je LOW, ne HIGH. " +
        "A máš v posledním else noTone(bzucak)?",
      blockHint:
        "Bzučák hraje, i když nikdo nedrží. Ptáš se na LOW? Zmáčknuté tlačítko je LOW, ne HIGH. " +
        "A máš v posledním „jinak“ blok „ztiš pin 8“?",
    },
    {
      label: "Drží hráč 1: hluboký tón",
      iterations: 3,
      pressed: ["hrac1"],
      verify: (frames) => {
        const hz = buzzerMaxFrequency(frames);
        return hz >= 31 && hz <= LOW_MAX;
      },
      hint:
        `Hráč 1 není slyšet, nebo má tón vyšší než ${LOW_MAX}${NBSP}Hz. Patří k němu pin 7. ` +
        "A je otázka na hráče 2 v else? Když stojí zvlášť pod první, bzučák zase ztiší.",
      blockHint:
        `Hráč 1 není slyšet, nebo má tón vyšší než ${LOW_MAX}${NBSP}Hz. Patří k němu pin 7. ` +
        "A je otázka na hráče 2 uvnitř „jinak“? Když stojí zvlášť pod první, bzučák zase ztiší.",
    },
    {
      label: "Drží hráč 2: vysoký tón",
      iterations: 3,
      pressed: ["hrac2"],
      verify: (frames) => buzzerMaxFrequency(frames) >= HIGH_MIN,
      hint:
        `Hráč 2 není slyšet, nebo má tón nižší než ${HIGH_MIN}${NBSP}Hz. Ptáš se na pin 4? ` +
        "A hraje pro něj jiný tón než pro hráče 1?",
    },
    {
      label: "Drží oba: pořád něco hraje",
      iterations: 3,
      pressed: ["hrac1", "hrac2"],
      verify: (frames) => buzzerSounded(frames),
      hint: "Když drží oba, má hrát ten, na koho se program ptá jako na prvního.",
    },
    {
      label: "Po puštění zase ticho",
      iterations: 3,
      pressed: ["hrac1"],
      release: true,
      verify: buzzerSilentAtEnd,
      hint:
        "Skutečný bzučák hraje, dokud mu program neřekne dost. Tady sice po puštění ztichne sám, " +
        "ale na stole by pískal dál. Do posledního else patří noTone(bzucak);",
      blockHint:
        "Skutečný bzučák hraje, dokud mu program neřekne dost. Tady sice po puštění ztichne sám, " +
        "ale na stole by pískal dál. Do posledního „jinak“ patří „ztiš pin 8“.",
    },
  ],
};
