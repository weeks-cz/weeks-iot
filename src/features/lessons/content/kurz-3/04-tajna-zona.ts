import { ledEverOn, ledNeverOn, type Lesson } from "../../types";
import {
  analogRead,
  compare,
  digitalWrite,
  ifElse,
  num,
  pinMode,
  program,
} from "@/features/blocks/program";

/**
 * Kurz 3, lekce 4 – tajná zóna.
 *
 * Knoflík i jednu hranici dítě zná z kurzu 2. Nové je rozmezí: číslo musí
 * být větší než jedna hranice a zároveň menší než druhá. V blocích není
 * „a zároveň“, takže se skládá podmínka do podmínky. V kódu projde i `&&`
 * a poslední nápověda ho ukáže.
 *
 * ── Dvě „jinak“ ────────────────────────────────────────────────────────────
 * Vnořená podmínka potřebuje zhasnout na dvou místech a jedno se snadno
 * zapomene. Kontroly proto knoflíkem ze zóny opravdu vyjedou
 * (`sensorsThen`), jednou nahoru a jednou dolů. V živém náhledu se tahle
 * chyba neukáže: každý posun jezdce pustí program od začátku a LED začíná
 * zhasnutá. Nápověda to proto říká.
 *
 * Zkouší se na 560, 650 a 740. Kdo zónu zúží kolem 650, projde.
 */
export const tajnaZona: Lesson = {
  slug: "tajna-zona",
  order: 4,
  title: "Tajná zóna",
  goal: "Naučíš se vložit podmínku do podmínky a hlídat, jestli je číslo mezi dvěma hranicemi.",
  celebrate: {
    title: "je nastražená.",
    line: "LED svítí, jen když je knoflík přesně mezi tvými dvěma čísly. Kousek vedle a je tma.",
  },
  minutes: 25,
  legacyTaskId: "beginner-potentiometer",

  brief: [
    "Schováš do knoflíku tajné místo. LED se rozsvítí, jen když se knoflík trefí mezi dvě čísla. Kousek pod nimi i kousek nad nimi je tma.",
    "Jednu hranici už umíš: je číslo větší než 600? Jenže to platí i pro 900. Aby vznikla zóna, musíš se zeptat ještě jednou: a je menší než 700?",
    "Až to bude hotové, posouvej jezdec „Otočení“ a hledej, kde se LED rozsvítí. Potom zónu přesuň jinam a nech hledat kamaráda.",
  ],

  concept: {
    title: "Podmínka v podmínce",
    body:
      "Dovnitř „když“ můžeš dát další „když“. Arduino se na druhou otázku zeptá, jen když na první přišlo „ano“. " +
      "LED tak svítí, až když platí obojí: číslo je větší než 600 a zároveň menší než 700. " +
      "Pozor na „jinak“. Každá otázka má svoje a LED musí zhasnout v obou.",
  },

  palette: ["breadboard-half", "potentiometer", "led-green", "resistor-220"],

  wiring: {
    parts: [
      { role: "arduino", type: "arduino-uno", label: "Arduino" },
      { role: "knoflik", type: "potentiometer", label: "potenciometr" },
      { role: "led", type: "led-green", label: "zelená LED" },
      { role: "odpor", type: "resistor-220", label: "rezistor" },
    ],
    connections: [
      {
        from: { role: "arduino", pin: "5V" },
        to: { role: "knoflik", pin: "terminal-b" },
        hint: "Nožičku knoflíku s popiskem VCC spoj s pinem 5V.",
      },
      {
        from: { role: "knoflik", pin: "terminal-a" },
        to: { role: "arduino", pin: "GND-1" },
        hint: "Nožičku knoflíku s popiskem GND spoj se zemí (GND).",
      },
      {
        from: { role: "knoflik", pin: "signal" },
        to: { role: "arduino", pin: "A0" },
        hint: "Prostřední nožičku SIG veď na pin A0. Tudy chodí číslo z knoflíku.",
      },
    ],
    series: [
      {
        from: { role: "arduino", pin: "D10" },
        to: { role: "arduino", pin: "GND-1" },
        led: { role: "led", anode: "anode", cathode: "cathode" },
        resistor: "resistor-220",
        hint: "Zelenou LED zapoj na pin 10. Rezistor patří do téže řady.",
      },
    ],
  },

  wiringHints: [
    "Knoflík má pod nožičkami popisky: VCC patří na 5V, GND na zem a prostřední SIG na A0.",
    "Zelená LED patří na pin 10 přes rezistor, její kratší nožička na zem.",
    "Arduino má tři piny GND a ty potřebuješ dva. Je jedno, které to budou.",
  ],

  programGoal:
    "Když je číslo z knoflíku (A0) mezi 600 a 700, zelená LED na pinu\u00a010 svítí. Jinak je tma.",

  starterCode: `int knoflik = A0;
int led = 10;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  int hodnota = analogRead(knoflik);

  // ÚKOL 1: Je hodnota větší než 600?
  // ÚKOL 2: Když ano, zeptej se uvnitř znovu: je menší než 700?
  //         Když ano, rozsviť LED. Jinak ji zhasni.
  // ÚKOL 3: I první otázka potřebuje svoje „jinak“: zhasni LED.

}
`,

  codeHints: [
    "Začni první otázkou: if (hodnota > 600) { … }",
    "Dovnitř dej druhou: if (hodnota < 700) { digitalWrite(led, HIGH); } else { digitalWrite(led, LOW); }",
    "Za celou první podmínku přidej její vlastní: else { digitalWrite(led, LOW); }",
    "Na jezdci je zóna zhruba mezi 59 a 68\u00a0%. Celý knoflík má 1023 dílků.",
    "Zkratka: obě otázky jde spojit. if (hodnota > 600 && hodnota < 700) – dvě && znamenají „a zároveň“ a stačí jedno else.",
    "Zkus užší zónu kolem čísla 650, třeba od 640 do 660. Až budou všechny body zelené, přesuň zónu jinam a vyzvi kamaráda. Kontroly hledají LED kolem 650, takže přesunutou zónu už neuznají.",
  ],

  solution: `int knoflik = A0;
int led = 10;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  int hodnota = analogRead(knoflik);

  if (hodnota > 600) {
    if (hodnota < 700) {
      digitalWrite(led, HIGH);
    } else {
      digitalWrite(led, LOW);
    }
  } else {
    digitalWrite(led, LOW);
  }
}
`,

  blocks: {
    starter: program({ setup: [pinMode(10, "OUTPUT")] }),
    solution: program({
      setup: [pinMode(10, "OUTPUT")],
      loop: [
        ifElse(
          compare(analogRead("A0"), ">", num(600)),
          [
            ifElse(
              compare(analogRead("A0"), "<", num(700)),
              [digitalWrite(10, "HIGH")],
              [digitalWrite(10, "LOW")],
            ),
          ],
          [digitalWrite(10, "LOW")],
        ),
      ],
    }),
    steps: [
      "Zeptej se: je číslo z pinu A0 větší než 600?",
      "Když ano, zeptej se uvnitř znovu: je menší než 700? Když ano, rozsviť LED na pinu\u00a010. Jinak ji zhasni.",
      "I první otázka má svoje „jinak“. Zhasni LED i tam.",
    ],
    hints: [
      "Do „pak pořád dokola“ dej „když … udělej … jinak“ a do něj porovnání „přečti analogový pin A0“ > 600.",
      "Do „udělej“ vlož druhé „když … udělej … jinak“ s porovnáním „přečti analogový pin A0“ < 700.",
      "Do vnitřního „udělej“ patří „na pin 10 pošli HIGH“, do vnitřního „jinak“ „na pin 10 pošli LOW“.",
      "Do vnějšího „jinak“ dej ještě jednou „na pin 10 pošli LOW“.",
      "Na jezdci je zóna zhruba mezi 59 a 68\u00a0%. Celý knoflík má 1023 dílků.",
      "Zkus užší zónu kolem čísla 650, třeba od 640 do 660. Až budou všechny body zelené, přesuň zónu jinam a vyzvi kamaráda. Kontroly hledají LED kolem 650, takže přesunutou zónu už neuznají.",
    ],
  },

  checks: [
    {
      label: "V zóně LED svítí",
      iterations: 3,
      sensors: { knoflik: 650 },
      verify: (frames, ctx) => ledEverOn(frames, ctx.comp("led")),
      hint:
        "Knoflík posílá 650 a LED nesvítí. Je první otázka hodnota > 600 a druhá, uvnitř ní, hodnota < 700? " +
        "Když sedí, zkontroluj knoflík: VCC na 5V, GND na zemi a SIG na A0.",
      blockHint:
        "Knoflík posílá 650 a LED nesvítí. Ptá se vnější „když“, jestli je číslo > 600, a vnitřní, jestli je < 700? " +
        "Když sedí, zkontroluj knoflík: VCC na 5V, GND na zemi a SIG na A0.",
    },
    {
      label: "Nad zónou LED zhasne",
      iterations: 4,
      sensors: { knoflik: 650 },
      sensorsThen: { knoflik: 740 },
      verify: (frames, ctx) => ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Knoflík vyjel ze zóny nahoru na 740 a LED svítí dál. Ptáš se i na hodnota < 700 a má tahle otázka svoje else, které LED zhasne? " +
        "Když posouváš jezdcem, chybějící else nepoznáš, protože se program pokaždé pustí znovu.",
      blockHint:
        "Knoflík vyjel ze zóny nahoru na 740 a LED svítí dál. Ptáš se i na číslo < 700 a je ve vnitřním „jinak“ blok „na pin 10 pošli LOW“? " +
        "Když posouváš jezdcem, chybějící blok nepoznáš, protože se program pokaždé pustí znovu.",
    },
    {
      label: "Pod zónou LED zhasne",
      iterations: 4,
      sensors: { knoflik: 650 },
      sensorsThen: { knoflik: 560 },
      verify: (frames, ctx) => ledNeverOn(frames, ctx.comp("led")),
      hint:
        "Knoflík vyjel ze zóny dolů na 560 a LED svítí dál. Ptáš se na hodnota > 600 a má i tahle první otázka svoje else, které LED zhasne? " +
        "Když posouváš jezdcem, chybějící else nepoznáš, protože se program pokaždé pustí znovu.",
      blockHint:
        "Knoflík vyjel ze zóny dolů na 560 a LED svítí dál. Ptáš se na číslo > 600 a je i ve vnějším „jinak“ blok „na pin 10 pošli LOW“? " +
        "Když posouváš jezdcem, chybějící blok nepoznáš, protože se program pokaždé pustí znovu.",
    },
  ],
};
