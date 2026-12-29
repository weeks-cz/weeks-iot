import type { SimulationFrame } from "@/features/circuit/simulate";
import { buzzerSilentAtEnd, buzzerSounded, type Lesson } from "../../types";
import {
  compare,
  digitalRead,
  ifElse,
  level,
  loopValue,
  noTone,
  pinMode,
  program,
  repeat,
  toneValue,
  wait,
} from "@/features/blocks/program";

/** Nezlomitelná mezera mezi číslem a jednotkou i mezi slovem „pin“ a číslem. */
const NBSP = "\u00a0";

/**
 * Jede výška tónu plynule? Aspoň osm různých tónů a mezi nejnižším
 * a nejvyšším slyšitelný rozdíl.
 *
 * Směr se schválně nehlídá: zespodu nahoru je to start rakety a lekce ho
 * sama nabízí. Bez čekání zazní jen poslední tón, takže to pozná i chybějící
 * „počkej“; s čekáním moc dlouhým se výška za minutu běhu skoro nehne.
 */
function pitchSlides(frames: SimulationFrame[]): boolean {
  const tones = new Set(
    frames.flatMap((f) => f.buzzers.map((b) => b.frequency)).filter((hz) => hz > 0),
  );
  return tones.size >= 8 && Math.max(...tones) >= 1.5 * Math.min(...tones);
}

/**
 * Kurz 3, lekce 2 – laser.
 *
 * Tlačítko s bzučákem dítě zná z kurzu 1 a z minulé lekce, opakování
 * s hodnotou z plynulého jasu. Nová je jediná věc: hodnota z opakování
 * může být i výška tónu. Schválně minimum součástek, ať zbude čas na zvuk.
 *
 * ── Jiné než skutečná deska ────────────────────────────────────────────────
 * V náhledu laser po puštění spouště ztichne hned, protože se program pustí
 * znovu. Skutečné Arduino výstřel nejdřív dojede – během opakování se na
 * tlačítko neptá. Zadání to dítěti říká.
 */
export const laser: Lesson = {
  slug: "laser",
  order: 2,
  title: "Laser",
  goal: "Zjistíš, že číslo z opakování může být i výška tónu.",
  celebrate: {
    title: "je nabitý.",
    line: "Zmáčkneš spoušť a zvuk sjede z výšky dolů jako ve hře.",
  },
  minutes: 20,
  legacyTaskId: "beginner-buzzer-button",

  brief: [
    "Pjúúú! Postavíš laser ze hry. Tlačítko je spoušť, bzučák dělá zvuk výstřelu.",
    "Takový zvuk nejsou dva tóny, ale stovky tónů těsně za sebou, každý o kousek nižší. Psát je po jednom by trvalo celý den. Opakování je projede samo.",
    "Až to bude hotové, podrž spoušť a poslouchej. Skutečný bzučák výstřel vždycky dohraje do konce, i když spoušť pustíš dřív.",
  ],

  concept: {
    title: "Číslo z opakování jde i slyšet",
    body:
      "U plynulého jasu měnilo opakování svit LED. Teď totéž číslo pošleš bzučáku jako výšku tónu. " +
      `Opakování začne nahoře na 2000${NBSP}Hz a při každém kroku ubere jedničku, až dojede na 200${NBSP}Hz. ` +
      `Mezi kroky stačí počkat 1${NBSP}ms. Bez čekání proletí tak rychle, že z výstřelu není nic slyšet.`,
  },

  palette: ["breadboard-half", "piezo-buzzer", "pushbutton"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "bzucak", type: "piezo-buzzer", label: "bzučák" },
      { role: "spoust", type: "pushbutton", label: "tlačítko" },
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
        to: { role: "spoust", pin: "1a" },
        hint: "Tlačítko: jednu stranu spoj s pinem 7.",
      },
      {
        from: { role: "spoust", pin: "2a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Tlačítko: druhou stranu spoj se zemí (GND).",
      },
    ],
  },

  wiringHints: [
    "Tlačítko dej přes prostřední drážku desky, ať má každá strana svůj sloupec.",
    "Bzučák: + na pin 8, − na zem. Rezistor nepotřebuje.",
    "Tlačítko: jedna strana na pin 7, druhá na zem.",
  ],

  programGoal:
    "Držíš spoušť (pin\u00a07): tón sjede z výšky dolů. Nedržíš: ticho.",

  starterCode: `int bzucak = 8;
int spoust = 7;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(spoust, INPUT_PULLUP);
}

void loop() {
  // Zmáčknuté tlačítko čte LOW.
  // ÚKOL 1: Drží někdo spoušť? Projeď smyčkou for výšku od 2000 dolů k 200.
  //         Uvnitř zahraj tón s touhle výškou a počkej 1 ms.
  // ÚKOL 2: Jinak bzučák ztiš.

}
`,

  codeHints: [
    "Začni otázkou: if (digitalRead(spoust) == LOW) { … } else { noTone(bzucak); }",
    "Dovnitř if patří smyčka dolů: for (int vyska = 2000; vyska >= 200; vyska--) { … }",
    "A do smyčky tón s měnící se výškou a krátká pauza: tone(bzucak, vyska); delay(1);",
    `Zkus jiný zvuk: začni na 1000${NBSP}Hz, nebo počkej 2${NBSP}ms místo jedné.`,
    "Start rakety je laser pozpátku: for (int vyska = 200; vyska <= 2000; vyska++)",
  ],

  solution: `int bzucak = 8;
int spoust = 7;

void setup() {
  pinMode(bzucak, OUTPUT);
  pinMode(spoust, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(spoust) == LOW) {
    for (int vyska = 2000; vyska >= 200; vyska--) {
      tone(bzucak, vyska);
      delay(1);
    }
  } else {
    noTone(bzucak);
  }
}
`,

  blocks: {
    starter: program({ setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP")] }),
    solution: program({
      setup: [pinMode(8, "OUTPUT"), pinMode(7, "INPUT_PULLUP")],
      loop: [
        ifElse(
          compare(digitalRead(7), "==", level("LOW")),
          [repeat(2000, 200, [toneValue(8, loopValue()), wait(1)])],
          [noTone(8)],
        ),
      ],
    }),
    steps: [
      "Piny už jsou nastavené: bzučák je na pinu\u00a08, spoušť na pinu\u00a07.",
      "Když někdo drží spoušť (pin\u00a07 je LOW), projeď opakováním čísla od 2000 dolů do 200.",
      `V opakování zahraj tón, jehož výška je hodnota z opakování, a počkej 1${NBSP}ms.`,
      "Jinak bzučák ztiš.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ a do okénka porovnání „přečti pin 7“ = LOW. Do „jinak“ patří „ztiš pin 8“.",
      "Do „udělej“ dej „opakuj od 2000 do 200 dolů“.",
      `Dovnitř opakování dej „tón na pinu 8 s výškou“ a do jeho okénka „hodnota z opakování“. Pod to „počkej 1${NBSP}ms“.`,
      `Zkus jiný zvuk: začni na 1000${NBSP}Hz, nebo počkej 2${NBSP}ms místo jedné.`,
      "Start rakety je laser pozpátku: opakuj od 200 do 2000 a přepni „dolů“ na „nahoru“.",
    ],
  },

  checks: [
    {
      label: "Spoušť nikdo nedrží: ticho",
      iterations: 3,
      pressed: [],
      verify: (frames) => !buzzerSounded(frames),
      hint:
        "Laser střílí sám. Je celá smyčka uvnitř if? A ptáš se na LOW? Zmáčknuté tlačítko je LOW, ne HIGH.",
      blockHint:
        "Laser střílí sám. Je celé opakování uvnitř „udělej“? A ptáš se na LOW? Zmáčknuté tlačítko je LOW, ne HIGH.",
    },
    {
      label: "Držíš spoušť: ozve se zvuk",
      iterations: 1,
      pressed: ["spoust"],
      verify: (frames) => buzzerSounded(frames),
      hint:
        "Spoušť je zmáčknutá, ale bzučák mlčí. Jde smyčka od většího čísla k menšímu a má vyska-- " +
        "s podmínkou vyska >= 200?",
      blockHint:
        "Spoušť je zmáčknutá, ale bzučák mlčí. Je v „udělej“ opakování s tónem? Od 2000 do 200 se jde „dolů“, ne „nahoru“.",
    },
    {
      label: "Výška tónu jede plynule",
      iterations: 1,
      pressed: ["spoust"],
      verify: pitchSlides,
      hint:
        "Je slyšet jen jeden tón. Do tone patří proměnná ze smyčky, ne pevné číslo, a za něj delay(1). " +
        "S dlouhým čekáním by laser jel moc pomalu.",
      blockHint:
        "Je slyšet jen jeden tón. Do okénka výšky patří „hodnota z opakování“ a pod tón blok „počkej 1\u00a0ms“. " +
        "S dlouhým čekáním by laser jel moc pomalu.",
    },
    {
      label: "Po puštění zase ticho",
      iterations: 3,
      pressed: ["spoust"],
      release: true,
      verify: buzzerSilentAtEnd,
      hint:
        "Skutečný bzučák hraje, dokud mu program neřekne dost. Tady sice po puštění ztichne sám, " +
        "ale na stole by pískal dál. Do else patří noTone(bzucak);",
      blockHint:
        "Skutečný bzučák hraje, dokud mu program neřekne dost. Tady sice po puštění ztichne sám, " +
        "ale na stole by pískal dál. Do „jinak“ patří „ztiš pin 8“.",
    },
  ],
};
