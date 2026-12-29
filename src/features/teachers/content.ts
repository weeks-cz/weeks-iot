/**
 * Texty stránky pro učitele (`/pro-ucitele`).
 *
 * Tvrdí jen to, co učebna opravdu dělá, a nesmí odporovat mailu školám:
 * učebna NEMÁ třídní ani učitelské účty, přehled postupu ani hodnocení.
 *
 * Názvy tlačítek a kroků jsou opsané z lekce 1. Kdo změní průběh lekce 1,
 * musí projít i plán hodiny a pracovní list v `docs/pro-ucitele/`.
 */

export const TEACHER_CONTACT = {
  name: "Lukáš Kubík",
  phone: "+420 732 685 688",
  phoneHref: "tel:+420732685688",
  email: "lukas.kubik@weeks.cz",
} as const;

export const MATERIALS = [
  {
    href: "/materialy/weeks-plan-hodiny-lekce-1.pdf",
    title: "Plán hodiny",
    body: "Průběh po minutách, co říct dětem a kde se mohou zaseknout. 1 strana A4.",
  },
  {
    href: "/materialy/weeks-pracovni-list-lekce-1.pdf",
    title: "Pracovní list pro žáky",
    body: "Pět krátkých úkolů k první lekci. 1 strana A4, stačí černobílý tisk.",
  },
  {
    href: "/materialy/weeks-pracovni-list-lekce-1-reseni.pdf",
    title: "Řešení pracovního listu",
    body: "Vyplněný list s vysvětlením pro učitele. 1 strana A4.",
  },
] as const;

/** Průběh hodiny. Časy jsou odhad a musí dát dohromady 45 minut. */
export const LESSON_PLAN = [
  {
    minutes: 5,
    title: "Ukázka na projektoru",
    body: "Zeptáte se, co všechno doma rozsvěcí počítač, a ukážete, co děti za chvíli postaví.",
  },
  {
    minutes: 5,
    title: "Otevření lekce",
    body: "Děti otevřou ucebna.weeks.cz, zavřou lištu cookies a kliknou na „Zkusit první lekci“.",
  },
  {
    minutes: 12,
    title: "Zapojení obvodu",
    body: "Pět kroků: položit LED a rezistor, natáhnout tři drátky. Učebna ukazuje, který krok je na řadě.",
  },
  {
    minutes: 12,
    title: "Program ze dvou bloků",
    body: "Děti přetáhnou dva bloky, spustí program a LED se rozsvítí.",
  },
  {
    minutes: 6,
    title: "Pokus a pracovní list",
    body: "Přepnou HIGH na LOW, zapíšou, co se stalo, a vrátí to zpátky.",
  },
  {
    minutes: 5,
    title: "Závěr",
    body: "Společně si řeknete, co dělá program, k čemu je rezistor a proč drátek vede až do GND.",
  },
] as const;

/** Co si děti z lekce odnesou, řečeno učiteli. Klíč je slug lekce. */
export const LESSON_NOTES: Readonly<Record<string, string>> = {
  "rozsvit-ledku": "Uzavřený obvod, k čemu je rezistor, pin jako výstup.",
  blikani: "Program se opakuje pořád dokola. Pauza mezi kroky.",
  tlacitko: "Vstup a podmínka: program se rozhoduje podle toho, jestli je tlačítko stisknuté.",
  semafor: "Pořadí příkazů. Tři LED na společné zemi.",
  "plynuly-jas": "Hodnoty od 0 do 255 místo zapnuto a vypnuto. Opakování s měnící se hodnotou.",
  zvuk: "Bzučák a výška tónu. Spojení vstupu s výstupem.",
  "nocni-svetlo": "Světelný senzor a hranice, od které se světlo zapne. Závěrečný projekt.",
};

export const FAQ = [
  {
    q: "Musím umět Arduino?",
    a: "Ne. Projděte si před hodinou první lekci sami, je na ni počítáno 20 minut. Plán hodiny a řešení listu pokrývají místa, kde se začátečník snadno zasekne.",
  },
  {
    q: "Musí se děti registrovat?",
    a: "Na první lekci ne. Na celý kurz zakládá účet rodič, od 15 let si ho žák založí sám. Díky účtu se ukládá postup a po dokončení kurzu je k dispozici certifikát. Škola ani učitel účet nezakládá.",
  },
  {
    q: "Co se ukládá o dětech, které účet nemají?",
    a: "Rozdělaný obvod a program zůstávají jen v prohlížeči daného počítače. Nám prohlížeč posílá pod náhodným identifikátorem, odkud návštěva přišla, kterou lekci někdo začal a dokončil, ke kterému kroku došel, jestli si vyžádal nápovědu a jestli program fungoval. Jméno, e-mail ani IP adresu k tomu neukládáme.",
  },
  {
    q: "Uvidím, jak jsou děti daleko?",
    a: "V učebně ne, třídní účty ani přehled pro učitele nemá. V hodině to poznáte na obrazovce: po správném programu svítí LED a objeví se zelené hlášení „Funguje to!“.",
  },
  {
    q: "Jde to na tabletu?",
    a: "Ano, učebna běží v prohlížeči i na tabletu. Nejpohodlnější je ale počítač s myší. Na telefonu a malém tabletu se bloky vybírají klepnutím na tlačítko a pak se prstem dotáhnou na místo. Pokud máte ve třídě tablety, vyzkoušejte si před hodinou první lekci na jednom z nich.",
  },
  {
    q: "Na počítačích se střídají třídy. Vadí to?",
    a: "Nevadí, jen si prohlížeč pamatuje práci předchozího žáka. Ať děti otevřou lekci v anonymním okně, začnou tak s čistou deskou.",
  },
  {
    q: "Souvisí hodina s RVP?",
    a: "V RVP ZV ve znění z června 2023 se dotýká výstupů I-5-2-03 a I-5-2-04 pro 1. stupeň a I-9-2-05 a I-9-2-06 pro 2. stupeň: žák sestaví program v blokovém jazyce, vyzkouší ho a opraví v něm chybu. Opakování a větvení, které k výstupům také patří, přijdou až v dalších lekcích.",
  },
] as const;
