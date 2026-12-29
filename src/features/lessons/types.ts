import type { ComponentType } from "@/features/circuit/types";
import type { SimulationFrame } from "@/features/circuit/simulate";
import type { WiringSpec } from "@/features/circuit/wiring-check";
import type { WorkspaceState } from "@/features/blocks/program";

/**
 * Tvar lekce.
 *
 * ── Proč se kontroluje chování, a ne text kódu ─────────────────────────────
 * Původní kontrola porovnávala kód dítěte se vzory — u nočního světla
 * dokonce vyžadovala proměnnou pojmenovanou přesně `svetlo` a hranici
 * `< 400`. To znamená, že projde jediné řešení: to naše. Kdo napsal
 * `if (hodnota < 350)`, dostal „chybí porovnání", přestože jeho program
 * funguje líp.
 *
 * S emulátorem to není potřeba. Program se pustí a zkontroluje se, CO DĚLÁ:
 * když senzor hlásí tmu, svítí LED? Když světlo, zhasne? Projde každé
 * řešení, které funguje — a to je rozdíl mezi učením a opisováním.
 *
 * Vzory z `strict-rules.ts` zůstávají, ale jen jako zdroj NÁPOVĚDY, když
 * se dítě zasekne. Verdikt dávají chování.
 */

/**
 * Kdo je kdo v obvodu, který dítě postavilo.
 *
 * Bez tohohle by se kontrola musela ptát podle pořadí — a pořadí součástek
 * v obvodu je pořadí, v jakém je dítě položilo. Kdo u semaforu položí
 * nejdřív zelenou, měl by červenou na indexu dva a kontrola by ho poslala
 * opravovat funkční obvod.
 */
export interface CheckContext {
  /** Id součástky, která hraje danou roli ze zadání. */
  comp: (role: string) => string | null;
}

export interface LessonCheck {
  /** Co se zkouší. Dítě to uvidí jako řádek v seznamu. */
  label: string;
  /** Co mají číst vstupní piny během běhu. */
  pinInputs?: Record<number, number>;
  /**
   * Hodnoty senzorů podle role (0–1023), jako by je dítě nastavilo na
   * slideru. Na rozdíl od `pinInputs` jde signál přes obvod — kontrola tak
   * ověří i zapojení senzoru, ne jen program.
   */
  sensors?: Record<string, number>;
  /** Které tlačítko je při běhu stisknuté. Role z `wiring.parts`. */
  pressed?: string[];
  /**
   * Tlačítka z `pressed` se během běhu pustí. Pro otázku „přestane to, když
   * pustím?“ – bez toho má stisk po celý běh stejný stav a zapomenuté
   * ztišení nejde poznat.
   */
  release?: boolean;
  /**
   * Na co se senzory ze `sensors` během běhu otočí. Pro otázku „zhasne to,
   * když ze zóny vyjedu?“ – s knoflíkem na jednom místě po celý běh nejde
   * poznat zapomenuté „jinak“. `verify` pak dostane jen snímky z doby, kdy
   * už program novou hodnotu přečetl.
   */
  sensorsThen?: Record<string, number>;
  /** Kolik průchodů `loop()` spočítat, než se výsledek posoudí. */
  iterations?: number;
  /**
   * Posouzení snímků.
   *
   * Dostane všechny snímky běhu, ne jen poslední — u blikání je otázka
   * „změnilo se to někdy?", ne „jak to skončilo?".
   */
  verify: (frames: SimulationFrame[], ctx: CheckContext) => boolean;
  /** Co dítě uvidí, když tenhle bod neprojde. */
  hint: string;
  /**
   * Totéž v režimu bloků. Jen tam, kde `hint` diktuje kód („napiš
   * digitalWrite(led, HIGH)") — v blocích by dítě hledalo příkaz, který
   * nikde nevidí.
   */
  blockHint?: string;
}

export interface Lesson {
  slug: string;
  /** Pořadí v kurzu, od 1. */
  order: number;
  title: string;
  /** Jedna věta, co se dítě naučí. Ne co udělá — co se naučí. */
  goal: string;
  /** Odhad v minutách. */
  minutes: number;

  /**
   * Oslava po dokončení. Nadpis se skládá „{title} {celebrate.title}",
   * druhá půlka azurově — proto musí navazovat na název lekce.
   */
  celebrate: {
    /** Dovětek za názvem lekce, např. „jede." Končí tečkou nebo vykřičníkem. */
    title: string;
    /** Jedna věta, co dítě postavilo. */
    line: string;
  };
  /** Vlastní dovětek do lobby; chybějící klíč bere výchozí z `lobby/copy.ts`. */
  waiting?: Partial<Record<"next" | "wiring" | "code", string>>;

  /** Zadání. Krátké odstavce, žádná zeď textu. */
  brief: string[];
  /**
   * Krátký začátek: úvod a součástky na jedné obrazovce, tlačítko do
   * zapojování hned pod první větou a vysvětlení až pod ním. Jen pro první
   * lekci – dvě obrazovky čtení před prvním klepnutím měly tlačítko pod
   * okrajem na notebooku i na telefonu.
   */
  quickStart?: string;
  /** Nová věc, kterou lekce zavádí. Vysvětlená jednou a pořádně. */
  concept: { title: string; body: string } | null;

  /** Součástky, které se v téhle lekci nabízejí v paletě. */
  palette: ComponentType[];
  wiring: WiringSpec;
  /** Nápověda ke kroku se zapojováním, když si dítě neví rady. */
  wiringHints: string[];

  /**
   * Co má program dělat — jedna věta nad editorem, v blocích i v kódu.
   *
   * V kódu nese úkol i výchozí kód (komentáře „ÚKOL 1"). V blocích žádné
   * komentáře nejsou: dítě vidělo prázdný program a nevědělo, co postavit.
   */
  programGoal: string;

  /** Kód, se kterým lekce začíná. Nikdy prázdný — prázdno je paralyzující. */
  starterCode: string;
  /** Nápovědy ke kódu, odkrývané po jedné. */
  codeHints: string[];
  /** Referenční řešení. Ukáže se až po dokončení, nebo na vyžádání. */
  solution: string;

  checks: LessonCheck[];

  /**
   * Tatáž úloha v blocích.
   *
   * Bloky se překládají do Arduino C a kontrolují stejnými `checks` —
   * lekce tím nedostává druhé zadání, jen druhý způsob, jak ho napsat.
   * Paleta bloků se odvozuje z `solution` (`paletteFor`).
   */
  blocks: {
    starter: WorkspaceState;
    solution: WorkspaceState;
    /** Úkol po krocích — v blocích místo komentářů „ÚKOL" z výchozího kódu. */
    steps: string[];
    /** Nápovědy v řeči bloků, odkrývané po jedné jako `codeHints`. */
    hints: string[];
  };

  /** Reference na obrázek v /public/task-images, když existuje. */
  imageKey?: string;
  /** Původní id úlohy v legacy tasks.ts — pro dohledání souvislostí. */
  legacyTaskId: string;
}

/* ── Pomocníci pro psaní kontrol ────────────────────────────────────────── */

/**
 * Jasy jedné LED napříč snímky.
 *
 * `comp` je id součástky z `ctx.comp(role)`. Když se vynechá, bere se
 * první LED v obvodu — to stačí lekcím, které mají jedinou.
 */
function brightnesses(frames: SimulationFrame[], comp?: string | null): number[] {
  return frames.map((f) => {
    const led = comp ? f.leds.find((l) => l.compId === comp) : f.leds[0];
    return led?.brightness ?? 0;
  });
}

/** Svítila LED aspoň v jednom snímku? */
export function ledEverOn(frames: SimulationFrame[], comp?: string | null): boolean {
  return brightnesses(frames, comp).some((b) => b > 0);
}

/** Zůstala LED zhasnutá po celou dobu? */
export function ledNeverOn(frames: SimulationFrame[], comp?: string | null): boolean {
  return brightnesses(frames, comp).every((b) => b === 0);
}

/** Změnil se stav LED v průběhu — tedy bliká? */
export function ledBlinked(frames: SimulationFrame[], comp?: string | null): boolean {
  const states = brightnesses(frames, comp).map((b) => b > 0);
  return states.some(Boolean) && states.some((s) => !s);
}

/** Nabyl jas víc než dvou různých hodnot? Poznávací znamení PWM. */
export function ledFaded(frames: SimulationFrame[], comp?: string | null): boolean {
  const levels = new Set(brightnesses(frames, comp));
  levels.delete(0);
  return levels.size >= 3;
}

/**
 * Jak dlouho běh trval, v ms virtuálního času. Poslední snímek začíná
 * v okamžiku svého stavu a drží až do konce — proto ne `elapsedMs` posledního.
 */
export function runDurationMs(frames: SimulationFrame[]): number {
  const last = frames.at(-1);
  if (!last) return 0;
  return last.elapsedMs + (last.durationMs ?? 0);
}

/**
 * Nejkratší doba, po kterou musí stav vydržet, aby se počítal jako pauza.
 * Kratší zhasnutí je už jen záblesk, ne pauza mezi změnami.
 */
export const PAUSE_MS = 50;

/**
 * Je mezi svícením a tmou pauza? Stav „svítí" i stav „nesvítí" musí každý
 * vydržet aspoň PAUSE_MS. Bez delay() obojí trvá nula a LED jen svítí.
 */
export function ledPausesBetweenChanges(frames: SimulationFrame[], comp?: string | null): boolean {
  let onLong = false;
  let offLong = false;
  frames.forEach((f, i) => {
    const b = brightnesses([f], comp)[0] ?? 0;
    const d = f.durationMs ?? (frames[i + 1]?.elapsedMs ?? f.elapsedMs) - f.elapsedMs;
    if (d < PAUSE_MS) return;
    if (b > 0) onLong = true;
    else offLong = true;
  });
  return onLong && offLong;
}

/** Rozsvítí se a pak už nezhasne? Pro lekci „rozsviť", ne „blikej". */
export function ledStaysOn(frames: SimulationFrame[], comp?: string | null): boolean {
  const states = brightnesses(frames, comp).map((b) => b > 0);
  const first = states.indexOf(true);
  return first >= 0 && states.slice(first).every(Boolean);
}

/**
 * Nejvyšší jas LED během běhu (0–255).
 *
 * U stmívače se ptáme „jak moc svítí“, ne jen „svítí?“: knoflík napůl
 * má dát LED napůl. Běh se vstupem, který se nemění, má jas stálý, takže
 * maximum je zároveň ten jas, který dítě vidí.
 */
export function ledMaxBrightness(frames: SimulationFrame[], comp?: string | null): number {
  return Math.max(0, ...brightnesses(frames, comp));
}

/** Rozezněl se bzučák? */
export function buzzerSounded(frames: SimulationFrame[]): boolean {
  return frames.some((f) => f.buzzers.some((b) => b.frequency > 0));
}

/**
 * Nejvyšší frekvence bzučáku během běhu (Hz), 0 když mlčel.
 *
 * Theremin se ptá „jak vysoko hraje“: knoflík dole má dát hluboký tón,
 * nahoře vysoký. Vstup se během jednoho běhu nemění, takže tón je stálý.
 */
export function buzzerMaxFrequency(frames: SimulationFrame[]): number {
  return Math.max(0, ...frames.flatMap((f) => f.buzzers.map((b) => b.frequency)));
}

/**
 * Je na konci běhu ticho? S `release` tedy „ztichne po puštění?“.
 *
 * Bzučák, který nezazněl vůbec, projde taky: že má hrát, hlídá jiný bod.
 */
export function buzzerSilentAtEnd(frames: SimulationFrame[]): boolean {
  return !(frames.at(-1)?.buzzers.some((b) => b.frequency > 0) ?? false);
}

/** Objevilo se v sériovém monitoru něco? */
export function serialHasOutput(frames: SimulationFrame[]): boolean {
  return frames.some((f) => f.serial.join("").trim().length > 0);
}

/** Vypsal program hodnotu, která se v průběhu měnila? */
export function serialChanged(frames: SimulationFrame[]): boolean {
  const lines = frames.at(-1)?.serial ?? [];
  const values = lines.map((l) => l.trim()).filter(Boolean);
  return new Set(values).size >= 2;
}
