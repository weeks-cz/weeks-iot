/**
 * Co lekce znamená pro rodiče.
 *
 * Cíle lekcí (`goal`) mluví k dítěti („Naučíš se…“) a certifikát shrnuje
 * celý kurz. Přehled i měsíční e-mail potřebují jednu krátkou větu za KAŽDOU
 * hotovou lekci, a to pro někoho, kdo Arduino nikdy neviděl.
 *
 * Pravidla (hlídá je `lesson-notes.test.ts`):
 *  - `skill` je infinitiv, aby seděl za „Co už umí“ i „Co už umíš“ a aby
 *    nepotřeboval rod dítěte. Tvrdí jen to, co lekce opravdu kontroluje.
 *  - `built` je jméno věci bez vedlejší věty, skládá se do výčtu.
 *  - `ask` je otázka, na kterou dítě po lekci zná odpověď.
 *  - Nová lekce v `COURSES` bez záznamu tady shodí test.
 */
export interface LessonNote {
  skill: string;
  built: string;
  ask: string;
}

export const LESSON_NOTES: Readonly<Record<string, LessonNote>> = {
  "rozsvit-ledku": {
    skill: "Zapojit LED přes rezistor a rozsvítit ji programem",
    built: "první rozsvícená LED",
    ask: "K čemu je u LED rezistor?",
  },
  blikani: {
    skill: "Nechat LED blikat a v programu určit, jak rychle",
    built: "blikající LED",
    ask: "Co se v programu změní, aby LED blikala rychleji?",
  },
  tlacitko: {
    skill: "Číst tlačítko a podle něj se v programu rozhodnout",
    built: "LED na tlačítko",
    ask: "Jak Arduino pozná, že je tlačítko zmáčknuté?",
  },
  semafor: {
    skill: "Seřadit kroky programu tak, aby tři světla svítila ve správném pořadí",
    built: "semafor ze tří LED",
    ask: "Proč u semaforu záleží na pořadí kroků?",
  },
  "plynuly-jas": {
    skill: "Měnit jas LED plynule, krok po kroku ve smyčce",
    built: "LED s plynulým jasem",
    ask: "Jak se LED rozsvítí pomalu, a ne naráz?",
  },
  zvuk: {
    skill: "Zahrát tón na bzučák po stisku tlačítka",
    built: "bzučák na tlačítko",
    ask: "Kde se v programu nastaví výška tónu?",
  },
  "nocni-svetlo": {
    skill: "Číst světelný senzor a podle něj rozsvítit LED",
    built: "noční světlo",
    ask: "Jak to světlo pozná, že je tma?",
  },
  stmivac: {
    skill: "Řídit jas světla otočným knoflíkem",
    built: "stmívač",
    ask: "Jak se z otočení knoflíku stane jas světla?",
  },
  "ukazatel-hladiny": {
    skill: "Rozhodovat v programu podle několika hranic naráz",
    built: "ukazatel hladiny ze tří LED",
    ask: "Kdy se rozsvítí druhá a kdy třetí LED?",
  },
  theremin: {
    skill: "Měnit výšku tónu otočným knoflíkem",
    built: "theremin ovládaný knoflíkem",
    ask: "Proč se tón mění, když se otáčí knoflíkem?",
  },
  alarm: {
    skill: "Spustit blikání a pípání, když senzor zachytí světlo",
    built: "alarm na krabičku",
    ask: "Jak alarm pozná, že někdo krabičku otevřel?",
  },
  "chytra-lampicka": {
    skill: "Spojit světelný senzor a knoflík v jednom programu",
    built: "chytrá lampička",
    ask: "Co rozhoduje, jestli lampička svítí, a co jak moc?",
  },
  "bzucak-pro-dva": {
    skill: "Rozlišit v programu dvě tlačítka a každému dát jiný tón",
    built: "bzučák pro dva hráče",
    ask: "Čí tón hraje, když tlačítka drží oba hráči, a proč?",
  },
  laser: {
    skill: "Nechat opakování plynule měnit výšku tónu",
    built: "laser se zvukem výstřelu",
    ask: "Jak vznikne zvuk, který sjíždí dolů?",
  },
  "starter-zavodu": {
    skill: "Použít opakování jako počítadlo a zopakovat kroky přesně třikrát",
    built: "startér závodu",
    ask: "Proč opakování od 0 do 3 proběhne čtyřikrát?",
  },
  "tajna-zona": {
    skill: "Hlídat v programu, jestli je číslo mezi dvěma hranicemi",
    built: "tajná zóna na knoflíku",
    ask: "Proč na hlídání zóny nestačí jedna otázka?",
  },
};

export function lessonNote(slug: string): LessonNote | null {
  return Object.hasOwn(LESSON_NOTES, slug) ? LESSON_NOTES[slug]! : null;
}
