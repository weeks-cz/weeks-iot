import { ledMaxBrightness, ledNeverOn, type Lesson } from "../../types";
import {
  analogRead,
  analogWrite,
  mapRange,
  pinMode,
  program,
  wait,
} from "@/features/blocks/program";

/** Nezlomitelná mezera mezi číslem a jednotkou („5 V“ se nesmí rozdělit). */
const NBSP = "\u00a0";

/**
 * Kurz 2, lekce 1 – stmívač.
 *
 * První lekce pro děti, které dokončily noční světlo. Navazuje přímo na
 * něj: tam senzor rozhodoval „tma, nebo světlo“ a jeho číslo se jen
 * porovnalo s hranicí. Tady se číslo ze vstupu poprvé PŘEPOČÍTÁ a použije
 * jako hodnota výstupu – knoflík napůl je LED napůl.
 *
 * Nová je jediná věc: `map()`. Bez ní nejde nic z dalšího plánu kurzu
 * (výška tónu z knoflíku, jas podle senzoru), proto jde první.
 *
 * Proč kontrola „napůl“: program, který jen porovná s hranicí a LED
 * zapne, projde „naplno“ i „na nule“. Teprve knoflík v půlce pozná, jestli
 * se hodnota opravdu přepočítává. Na konkrétním čísle nezáleží – projde
 * `map()` i dělení čtyřmi.
 */
export const stmivac: Lesson = {
  slug: "stmivac",
  order: 1,
  title: "Stmívač",
  goal: "Naučíš se přepočítat číslo z jednoho rozsahu do jiného – z otočení knoflíku uděláš jas LED.",
  celebrate: {
    title: "poslouchá.",
    line: "Otočíš knoflíkem a LED zesílí nebo zeslabí – jako lampička s kolečkem.",
  },
  minutes: 25,
  legacyTaskId: "beginner-potentiometer",

  brief: [
    "Navazuješ tam, kde skončilo noční světlo. Tam rozhodoval senzor sám. Teď budeš rozhodovat ty – otočným knoflíkem.",
    "Knoflík se jmenuje potenciometr. Posílá do Arduina číslo od 0 do 1023 podle toho, jak moc ho otočíš. LED ale chce jas od 0 do 255. Čísla do sebe nezapadají – a přesně to dnes vyřešíš.",
    "Až to bude hotové, posuň jezdec „Otočení“ pod obvodem. LED zesílí a zeslabí plynule, jako lampička s kolečkem.",
  ],

  concept: {
    title: "map() přepočítá rozsah",
    body:
      "Knoflík dává 0 až 1023, analogWrite bere 0 až 255. Kdybys poslal číslo z knoflíku " +
      "rovnou, LED by se chovala divně – 1023 se do 255 nevejde. " +
      "map(hodnota, 0, 1023, 0, 255) to přepočítá: půlka jednoho rozsahu je půlka druhého. " +
      "Stejně se dá z knoflíku udělat třeba výška tónu.",
  },

  palette: ["breadboard-half", "potentiometer", "led-red", "resistor-220"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "knoflik", type: "potentiometer", label: "potenciometr" },
      { role: "led", type: "led-red", label: "červená LED" },
      { role: "odpor", type: "resistor-220", label: "rezistor" },
    ],
    connections: [
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "knoflik", pin: "terminal-b" },
        hint: "Nožičku knoflíku s popiskem VCC spoj s 5V – odtud bere napětí.",
      },
      {
        from: { role: "knoflik", pin: "terminal-a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku s popiskem GND spoj se zemí Arduina.",
      },
      {
        from: { role: "knoflik", pin: "signal" },
        to: { role: "arduino", pin: "A0" },
        hint:
          "Prostřední nožičku SIG veď na pin A0. Tudy chodí číslo podle toho, " +
          "jak moc je knoflík otočený.",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D9" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "led", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "LED zapoj na pin 9 přes rezistor – jako u plynulého jasu. Pin 9 umí PWM.",
      },
    ],
  },

  wiringHints: [
    "Potenciometr má tři nožičky a pod nimi popisky GND, SIG a VCC.",
    "VCC na 5V, GND na GND a prostřední SIG na A0.",
    "Zapíchni knoflík do breadboardu, ať má každá nožička svůj sloupec.",
    "LED zapoj jako v lekci Plynulý jas – pin 9, přes rezistor, kratší nožička na zem.",
  ],

  programGoal: "Stmívač: čím víc otočíš knoflíkem na A0, tím jasněji svítí LED na pinu 9.",

  starterCode: `int knoflik = A0;
int led = 9;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  // ÚKOL 1: Přečti knoflík:  int hodnota = analogRead(knoflik);
  // ÚKOL 2: Přepočítej ho na jas:  int jas = map(hodnota, 0, 1023, 0, 255);
  // ÚKOL 3: Pošli jas do LED:  analogWrite(led, jas);
  // Chceš vidět čísla? Přidej Serial.println(jas); a delay(100);

}
`,

  codeHints: [
    "Přečti knoflík: int hodnota = analogRead(knoflik);",
    "Přepočítej ho na jas: int jas = map(hodnota, 0, 1023, 0, 255);",
    "Pošli jas do LED: analogWrite(led, jas); – digitalWrite by uměl jen zapnout a vypnout.",
    "Chceš vidět, co knoflík posílá? Serial.println(jas); a pod to delay(100);",
    "Až ti to projde, zkus v map() prohodit 0 a 255 na konci. Co teď dělá knoflík? Kontroly to pak neberou – chtějí, ať jas s knoflíkem roste – tak to vrať zpátky.",
  ],

  solution: `int knoflik = A0;
int led = 9;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int hodnota = analogRead(knoflik);
  int jas = map(hodnota, 0, 1023, 0, 255);
  analogWrite(led, jas);

  Serial.println(jas);
  delay(100);
}
`,

  blocks: {
    starter: program({ setup: [pinMode(9, "OUTPUT")] }),
    solution: program({
      setup: [pinMode(9, "OUTPUT")],
      loop: [analogWrite(9, mapRange(analogRead("A0"), 0, 1023, 0, 255)), wait(100)],
    }),
    steps: [
      "Přečti knoflík na pinu A0 a přepočítej jeho hodnotu z 0 až 1023 na 0 až 255.",
      "Přepočtené číslo nastav jako jas LED na pinu 9.",
      "Na konci chvilku počkej.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej blok „jas pinu 9 na“.",
      "Do jeho okénka vlož „přepočítej … z 0 až 1023 na 0 až 255“ a do okénka přepočtu „přečti analogový pin A0“.",
      `Pod to dej „počkej 100${NBSP}ms“, ať Arduino nečte knoflík zbytečně často.`,
      "Až ti to projde, zkus v přepočtu prohodit 0 a 255. Co teď dělá knoflík? Kontroly to pak neberou – chtějí, ať jas s knoflíkem roste – tak to vrať zpátky.",
    ],
  },

  checks: [
    {
      label: "Knoflík na nule: LED nesvítí",
      iterations: 3,
      /* A0 je na Uno pin číslo 14. */
      pinInputs: { 14: 0 },
      verify: (frames, ctx) => ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Knoflík je na nule, a LED přesto svítí. Posíláš do analogWrite hodnotu " +
        "z knoflíku, ne pevné číslo?",
      blockHint:
        "Knoflík je na nule, a LED přesto svítí. Je v okénku „jas pinu 9 na“ přepočet " +
        "z „přečti analogový pin A0“, ne pevné číslo?",
    },
    {
      label: "Knoflík napůl: LED svítí napůl",
      iterations: 3,
      pinInputs: { 14: 512 },
      /* 512 → 127 přes map(), 128 přes dělení čtyřmi. Tolerance je široká
         schválně: kontroluje se „napůl“, ne konkrétní vzorec. */
      verify: (frames, ctx) => {
        const level = ledMaxBrightness(frames, ctx.comp("led"));
        return level >= 64 && level <= 192;
      },
      hint:
        "Knoflík je napůl, ale LED svítí naplno, nebo vůbec. Přepočítej hodnotu – " +
        "map(hodnota, 0, 1023, 0, 255) – a výsledek pošli přes analogWrite.",
      blockHint:
        "Knoflík je napůl, ale LED svítí naplno, nebo vůbec. Použij „jas pinu 9 na“ " +
        "(ne „pošli HIGH“) a v okénku přepočet z 0 až 1023 na 0 až 255.",
    },
    {
      label: "Knoflík naplno: LED svítí naplno",
      iterations: 3,
      pinInputs: { 14: 1023 },
      verify: (frames, ctx) => ledMaxBrightness(frames, ctx.comp("led")) >= 250,
      hint:
        "Knoflík je otočený naplno, ale LED nesvítí naplno. Končí tvůj přepočet " +
        "na 255? A je LED na pinu 9, který umí PWM?",
      blockHint:
        "Knoflík je otočený naplno, ale LED nesvítí naplno. Končí tvůj přepočet " +
        "na 255? A je LED na pinu 9?",
    },
    {
      label: "Knoflík na obvodu: naplno otočený rozsvítí LED",
      iterations: 3,
      /* Hodnota přichází z potenciometru přes SIG na A0, ne z kontroly.
         Když chybí napájení nebo zem, knoflík nic neříká a bod padne. */
      sensors: { knoflik: 1023 },
      verify: (frames, ctx) => ledMaxBrightness(frames, ctx.comp("led")) >= 250,
      hint:
        `Knoflík na obvodu nic neposílá. Je VCC na 5${NBSP}V, GND na zemi ` +
        "a prostřední SIG na A0?",
    },
  ],
};
