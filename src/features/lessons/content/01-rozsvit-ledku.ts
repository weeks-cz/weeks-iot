import { ledEverOn, ledNeverOn, ledStaysOn, type Lesson } from "../types";
import {
  digitalWrite,
  pinMode,
  program,
} from "@/features/blocks/program";

/**
 * Lekce 1 — první kontakt.
 *
 * Nese celou aktivaci: je to jediná lekce, která běží bez účtu, a brána
 * 19. 10. měří právě její dokončení. Proto je nejvypilovanější a proto
 * má nejmenší možný rozsah — jedna LED, jeden pin, jedna podmínka.
 *
 * Tlačítko, které v původním zadání ovládalo druhou LED bez programu,
 * je vypuštěné. Bylo to hezké, ale míchalo dvě myšlenky naráz: „elektřina
 * teče" a „program rozhoduje". První lekce má mít jednu.
 */
export const lesson1: Lesson = {
  slug: "rozsvit-ledku",
  order: 1,
  title: "Rozsviť LEDku",
  goal: "Pochopíš, že Arduino je vypínač, který se ovládá slovem v programu.",
  celebrate: {
    title: "— a svítí.",
    line: "Svítí tvoje první LEDka, zapojená přes rezistor, jak se patří.",
  },
  // Název je rozkaz, výchozí dovětky by za ním neladily.
  waiting: {
    next: "— začneme tady.",
    wiring: "— dráty čekají.",
    code: "— chybí už jen program.",
  },
  minutes: 20,
  legacyTaskId: "beginner-led",
  imageKey: "led",

  brief: [
    "Rozsvítíš svoji první LED. Ne vypínačem — programem.",
    "Arduino má na kraji řadu pinů. Každý z nich umí být zapnutý (HIGH) nebo vypnutý (LOW), a ty mu řekneš který a kdy.",
    "Nejdřív obvod poskládáš, pak napíšeš tři řádky kódu. Až to bude sedět, LED se rozsvítí přímo tady na obrazovce.",
  ],

  quickStart:
    "Poskládáš obvod ze tří součástek a pak do něj pošleš program ze dvou bloků. " +
    "Poradíme ti každý krok.",

  concept: {
    title: "Proč tam musí být rezistor",
    body:
      "LED je nenasytná — kdyby mohla, vzala by si všechen proud, co jí Arduino nabídne, " +
      "a za vteřinu by se spálila. Rezistor je brzda: propustí jen tolik, kolik LED unese. " +
      "Bez něj to jednou blikne a je po ní. Proto ho tam kontrola vyžaduje.",
  },

  palette: ["breadboard-half", "led-red", "resistor-220"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "led", type: "led-red", label: "červená LED" },
      { role: "odpor", type: "resistor-220", label: "rezistor" },
    ],
    connections: [],
    series: [
      {
        from: { role: "arduino", pin: "D8" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "led", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint:
          "Delší nožička LED (anoda) musí být v řadě s pinem 8 a rezistorem. " +
          "Rezistor může stát na kterékoli straně LED — bez něj se LED spálí.",
      },
    ],
  },

  wiringHints: [
    "Začni od Arduina: vytáhni drátek z pinu 8.",
    "Do cesty mezi pin 8 a zemí vlož rezistor — kterákoli strana LED.",
    "Druhou nožičku LED spoj s GND, aby se obvod uzavřel.",
    "Nožičky LED nejsou stejné. Delší je anoda (kladná), kratší katoda.",
  ],

  programGoal: "Rozsviť LED na pinu 8 a nech ji svítit.",

  starterCode: `// Číslo pinu, na kterém máš LED.
int led = 8;

void setup() {
  // ÚKOL 1: Řekni Arduinu, že pin s LED bude OVLÁDAT.

}

void loop() {
  // ÚKOL 2: Rozsviť LED — pošli na pin HIGH.

}
`,

  codeHints: [
    "Do setup() patří pinMode(led, OUTPUT). Říká: „pin 8 bude něco ovládat, ne poslouchat.“",
    "Do loop() patří digitalWrite(led, HIGH). To je ten příkaz, co LED rozsvítí.",
    "HIGH znamená zapnuto, LOW vypnuto. Zkus si prohodit a uvidíš rozdíl.",
  ],

  solution: `int led = 8;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  digitalWrite(led, HIGH);
}
`,

  blocks: {
    starter: program({}),
    solution: program({
      setup: [pinMode(8, "OUTPUT")],
      loop: [digitalWrite(8, "HIGH")],
    }),
    steps: [
      "Řekni Arduinu, že pin 8 bude LED ovládat. To patří do „na začátku jednou“.",
      "Rozsviť LED: pošli na pin 8 HIGH. To patří do „pak pořád dokola“.",
    ],
    hints: [
      "Do části „na začátku jednou“ přetáhni blok „nastav pin 8 jako výstup“. Říká: pin 8 bude něco ovládat, ne poslouchat.",
      "Do části „pak pořád dokola“ přetáhni blok „na pin 8 pošli HIGH“. To je ten příkaz, co LED rozsvítí.",
      "HIGH znamená zapnuto, LOW vypnuto. Zkus si to v bloku přepnout a uvidíš rozdíl.",
    ],
  },

  checks: [
    {
      label: "LED svítí",
      iterations: 3,
      verify: (frames) => ledEverOn(frames),
      hint:
        "LED zatím nesvítí. Do loop() patří digitalWrite(led, HIGH) — a v setup() " +
        "musí být pinMode(led, OUTPUT), jinak Arduino neví, že má pin ovládat.",
      blockHint:
        "LED zatím nesvítí. Do „pak pořád dokola“ patří „na pin 8 pošli HIGH“ — a do „na začátku jednou“ blok „nastav pin 8 jako výstup“, jinak Arduino neví, že má pin ovládat.",
    },
    {
      label: "LED zůstane svítit",
      iterations: 3,
      /* Lekce 1 je o tom, že LED svítí a svítí dál. Blikání patří do lekce 2:
         program, který LED zase zhasne, tady neprojde. */
      verify: (frames) => ledStaysOn(frames),
      hint:
        "LED po chvíli zhasne. Tady má svítit pořád — zkontroluj, že v loop() " +
        "nezapisuješ LOW a že píšeš na pin, na kterém máš LED zapojenou.",
      blockHint:
        "LED po chvíli zhasne. Tady má svítit pořád — zkontroluj, jestli v „pak pořád dokola“ " +
        "nic LED nevypíná a jestli posíláš signál na pin, na kterém máš LED.",
    },
  ],
};

/**
 * Kontrola „zhasne, když má", schovaná do vlastní lekce až od dvojky.
 * V první lekci by přidala druhou myšlenku a rozmělnila ji.
 */
export const lesson1NegativeCheck = ledNeverOn;
