import { buzzerMaxFrequency, type Lesson } from "../../types";
import {
  analogRead,
  mapRange,
  pinMode,
  program,
  toneValue,
  wait,
} from "@/features/blocks/program";

const NBSP = "\u00a0";

/**
 * Kurz 2, lekce 3 – knoflíkový theremin.
 *
 * Theremin je hudební nástroj, na který se hraje bez dotyku – výšku tónu
 * mění vzdálenost ruky. Tady ji mění knoflík. Nová myšlenka: hodnota ze
 * senzoru nemusí jen rozhodovat (ano/ne) ani jen řídit jas – může být
 * PARAMETR čehokoli, třeba výšky tónu. `tone(pin, vyska)` bere proměnnou
 * stejně jako napsané číslo.
 *
 * Staví na `map()` ze stmívače: knoflík 0–1023 → tón 200–2000 Hz.
 *
 * Kontroly se ptají na rozsah, ne na přesné číslo. Pevný tón (440 pořád)
 * neprojde bodem „nahoře vysoko“; přepočet do jiného rozumného rozsahu
 * (třeba 100–1000 nebo 100–4000, jak radí nápověda) projde.
 */
export const theremin: Lesson = {
  slug: "theremin",
  order: 3,
  title: "Knoflíkový theremin",
  goal: "Zjistíš, že číslo ze senzoru může řídit cokoli – třeba výšku tónu.",
  celebrate: {
    title: "hraje.",
    line: "Nástroj, kterému otáčením knoflíku měníš výšku tónu – od basů po pištění.",
  },
  minutes: 20,
  legacyTaskId: "expert-arduino-piano",

  brief: [
    "Theremin je zvláštní hudební nástroj: hraje se na něj bez dotyku, výšku tónu mění vzdálenost ruky. Ten tvůj bude mít místo ruky knoflík.",
    "Bzučák už znáš ze zvuku na stisk. Tam hrál pořád stejně vysoko, 440 Hz. Teď výšku určí knoflík: dole hluboký tón, nahoře vysoký.",
    "Až to bude hotové, posouvej jezdec „Otočení“ a poslouchej, jak tón stoupá a klesá.",
  ],

  concept: {
    title: "Výška tónu z knoflíku",
    body:
      "tone(8, 440) hraje pořád stejně. Místo pevného čísla ale můžeš dát hodnotu, kterou " +
      "spočítáš z knoflíku přes map(), jako jas u stmívače – jen do jiného rozsahu, třeba " +
      "200 až 2000 Hz: tone(8, map(analogRead(A0), 0, 1023, 200, 2000)). V blocích vložíš " +
      "přepočet do okénka bloku tónu. Číslo ze senzoru tak může řídit cokoli, co bere číslo.",
  },

  palette: ["breadboard-half", "potentiometer", "piezo-buzzer"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "knoflik", type: "potentiometer", label: "potenciometr" },
      { role: "bzucak", type: "piezo-buzzer", label: "bzučák" },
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
        hint: "Prostřední nožičku SIG veď na A0.",
      },
      {
        from: { role: "arduino", pin: "D8" },
        to: { role: "bzucak", pin: "+" },
        hint: "Nožičku bzučáku označenou + spoj s pinem 8.",
      },
      {
        from: { role: "bzucak", pin: "-" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku bzučáku označenou − spoj se zemí.",
      },
    ],
  },

  wiringHints: [
    "Knoflík jako u stmívače: VCC na 5V, GND na GND, SIG na A0.",
    "Bzučák jako u zvuku na stisk: + na pin 8, − na zem. Rezistor nepotřebuje.",
  ],

  programGoal: "Theremin: knoflík na A0 určuje výšku tónu bzučáku na pinu 8.",

  starterCode: `int knoflik = A0;
int bzucak = 8;

void setup() {
  pinMode(bzucak, OUTPUT);
}

void loop() {
  // ÚKOL 1: Přečti knoflík:  int hodnota = analogRead(knoflik);
  // ÚKOL 2: Přepočítej ho na výšku tónu:
  //         int vyska = map(hodnota, 0, 1023, 200, 2000);
  // ÚKOL 3: Zahraj ji:  tone(bzucak, vyska);
  // Nakonec krátký delay(50).

}
`,

  codeHints: [
    "Přečti knoflík: int hodnota = analogRead(knoflik);",
    "Výška tónu: int vyska = map(hodnota, 0, 1023, 200, 2000);",
    "Zahraj ji: tone(bzucak, vyska); – místo čísla je tam proměnná.",
    "Zkus jiný rozsah, třeba 100 až 4000. Kde už to začne pískat?",
  ],

  solution: `int knoflik = A0;
int bzucak = 8;

void setup() {
  pinMode(bzucak, OUTPUT);
}

void loop() {
  int hodnota = analogRead(knoflik);
  int vyska = map(hodnota, 0, 1023, 200, 2000);
  tone(bzucak, vyska);
  delay(50);
}
`,

  blocks: {
    starter: program({ setup: [pinMode(8, "OUTPUT")] }),
    solution: program({
      setup: [pinMode(8, "OUTPUT")],
      loop: [toneValue(8, mapRange(analogRead("A0"), 0, 1023, 200, 2000)), wait(50)],
    }),
    steps: [
      "Přečti knoflík na pinu A0 a přepočítej ho z 0 až 1023 na 200 až 2000.",
      "Přepočtené číslo zahraj jako výšku tónu na pinu 8.",
      "Na konci krátce počkej.",
    ],
    hints: [
      `Do „pak pořád dokola“ dej „tón na pinu 8 s výškou … Hz“.`,
      "Do okénka výšky vlož „přepočítej“ a v něm přepiš rozsah na 200 až 2000.",
      "Do okénka přepočtu dej „přečti analogový pin A0“.",
      `Pod to „počkej 50${NBSP}ms“. Pak zkus jiný rozsah tónu.`,
    ],
  },

  checks: [
    {
      label: "Knoflík dole: hraje hluboký tón",
      iterations: 3,
      /* A0 je na Uno pin číslo 14. */
      pinInputs: { 14: 0 },
      verify: (frames) => {
        const hz = buzzerMaxFrequency(frames);
        return hz >= 31 && hz <= 700;
      },
      hint:
        "Knoflík je dole, ale bzučák mlčí nebo hraje moc vysoko. Hraješ tone(bzucak, vyska) " +
        "a vyska začíná na malém čísle, třeba 200?",
      blockHint:
        "Knoflík je dole, ale bzučák mlčí nebo hraje moc vysoko. Je v „pak pořád dokola“ tón s výškou z přepočtu, který začíná na malém čísle, třeba 200?",
    },
    {
      label: "Knoflík nahoře: hraje vysoký tón",
      iterations: 3,
      pinInputs: { 14: 1023 },
      verify: (frames) => buzzerMaxFrequency(frames) >= 900,
      hint:
        "Knoflík je nahoře, ale tón je pořád hluboký. Bereš výšku z knoflíku přes map(), " +
        "nebo hraješ pořád stejné číslo?",
      blockHint:
        "Knoflík je nahoře, ale tón je pořád hluboký. Je v okénku výšky přepočet z knoflíku, nebo pořád stejné číslo?",
    },
    {
      label: "Knoflík napůl: tón je mezi",
      iterations: 3,
      pinInputs: { 14: 512 },
      /* Strop je volný schválně: nápovědy radí zkusit jiný rozsah a dítě
         sáhne i po 100 až 4000 (napůl asi 2 050 Hz). S dřívějším stropem
         1 500 Hz tahle rada kontrolou neprošla. Hluboko a vysoko hlídají
         body „dole“ a „nahoře“. */
      verify: (frames) => {
        const hz = buzzerMaxFrequency(frames);
        return hz >= 300 && hz <= 3000;
      },
      hint: "Napůl otočený knoflík má hrát něco mezi hlubokým a vysokým tónem. Přepočítáváš celý rozsah 0 až 1023?",
      blockHint:
        "Napůl otočený knoflík má hrát něco mezi hlubokým a vysokým tónem. Přepočítáváš celý rozsah 0 až 1023?",
    },
    {
      label: "Knoflík na obvodu: nahoře hraje vysoko",
      iterations: 3,
      sensors: { knoflik: 1023 },
      verify: (frames) => buzzerMaxFrequency(frames) >= 900,
      hint:
        `Knoflík nebo bzučák na obvodu nejsou zapojené. Je VCC knoflíku na 5${NBSP}V, GND na zemi, ` +
        "SIG na A0 a bzučák + na pinu 8, − na zemi?",
    },
  ],
};
