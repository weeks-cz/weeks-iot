"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Braces, Check, Circle, Eye, Hand, Lightbulb, Play, Puzzle, Square, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert, Card, MonoLabel, Stepper } from "@/components/ui/Surface";
import { BlockEditor } from "@/features/blocks/components/BlockEditor";
import {
  readLocalEditorMode,
  resolveEditorMode,
  saveEditorMode,
  type EditorMode,
} from "@/features/blocks/mode";
import { saveEditorModeAction } from "@/features/children/editor-mode-action";
import { blocksToArduino, paletteFor, type WorkspaceState } from "@/features/blocks/program";
import { CircuitBuilder } from "@/features/circuit/components/CircuitBuilder";
import { useWokwiElements } from "@/features/circuit/components/useWokwiElements";
import { checkWiring } from "@/features/circuit/wiring-check";
import type { Circuit } from "@/features/circuit/types";
import { Celebration } from "./Celebration";
import { CodeEditor, CodeView } from "./CodeEditor";
import { PartsIntro } from "./PartsIntro";
import { CurrentStep, StepList } from "./WiringGuide";
import { SerialMonitor } from "./SerialMonitor";
import { useBuzzerSound } from "./useBuzzerSound";
import { NO_FRAMES, useFramePlayer } from "./useFramePlayer";
import { applyStep } from "../apply-step";
import { clearDraft, loadDraft, saveDraft } from "../draft";
import { draftStep } from "../draft-step";
import { runLessonChecks, type LessonRunResult } from "../run-check";
import { sameCode } from "../same-code";
import { lessonSeedCircuit } from "../seed-circuit";
import { vocabularyFor } from "../vocabulary";
import { currentStep, wiringSteps } from "../wiring-steps";
import type { LessonBuildDraft } from "@/features/collection/schema";
import { circuitMilestones, isLessonAction, type LessonMilestone } from "../milestones";
import { successScroll } from "../success-scroll";
import type { Lesson } from "../types";

const STEPS = ["Zadání", "Součástky", "Zapojení", "Program"] as const;
/** Lekce s krátkým začátkem má součástky na úvodní obrazovce. */
const QUICK_STEPS = ["Zadání", "Zapojení", "Program"] as const;

/** Po jak dlouhé době bez postupu v zapojování se nabídne pomoc. */
const STUCK_AFTER_MS = 25_000;

/** Výška lepivé hlavičky stránky. */
const HEADER_PX = 65;

/** Stabilní „žádný výpis" — SerialMonitor podle reference pozná nové řádky. */
const NO_LINES: string[] = [];

/* Indexy kroků. Pojmenované, protože `step === 2` po pár týdnech nikdo
   nepřečte a přidání kroku doprostřed by tiše rozhodilo zbytek. */
const STEP = { BRIEF: 0, PARTS: 1, WIRING: 2, CODE: 3 } as const;

interface Props {
  lesson: Lesson;
  /**
   * Zavolá se, až dítě projde všemi kontrolami. Zapíše postup.
   *
   * `hintsUsed` je počet nápověd, které si po cestě vyžádalo. Ukládá se
   * k postupu, protože „dokončeno na první dobrou" a „dokončeno se všemi
   * nápovědami" jsou o té lekci dvě úplně jiné zprávy.
   */
  onSolved: (hintsUsed: number, build: LessonBuildDraft) => void;
  /** Zavolá se, až si dítě výsledek prohlédne a chce jít dál. */
  onContinue: () => void;
  /** Nahlásí vyžádanou nápovědu — z toho se pozná, kde lekce drhne. */
  onHint?: (kind: "wiring" | "code", index: number) => void;
  /** První skutečná akce (klepnutí, stisk klávesy, tah). Může přijít víckrát. */
  onEngaged?: () => void;
  /** Milník průchodu. Každý nejvýš jednou za otevření lekce. */
  onMilestone?: (step: LessonMilestone) => void;
  /** Spuštěný program a jak dopadl. */
  onRun?: (result: { passed: boolean; attempt: number; mode: EditorMode }) => void;
  /**
   * Režim editoru uložený u profilu dítěte. `undefined` = anonym (nebo není
   * jasné, kdo se učí) — pak platí jen prohlížeč. `null` = profil ještě
   * nevybral a převezme volbu z prohlížeče.
   */
  childEditorMode?: EditorMode | null;
  /** Profil dítěte, pod kterým se ukládá koncept; anonym `null`. */
  profileId?: string | null;
}

/**
 * Průchod lekcí.
 *
 * Tři kroky: přečti zadání, zapoj obvod, napiš program. Pořadí není
 * kosmetické — kdo napíše kód dřív, než zapojí, uvidí mrtvý obvod a
 * nepozná, jestli je chyba v kódu, nebo v drátcích.
 *
 * ── Proč se kontroluje chování, a ne text kódu ─────────────────────────────
 * Program se doopravdy spustí nad obvodem, který dítě postavilo. Projde
 * každé řešení, které funguje — i to, které nás nenapadlo. Původní kontrola
 * porovnávala kód se vzorem a u nočního světla vyžadovala proměnnou
 * pojmenovanou přesně `svetlo`; kdo napsal `hodnota`, dostal chybu za
 * funkční program.
 */
export function LessonWorkbench({
  lesson,
  onSolved,
  onContinue,
  onHint,
  onEngaged,
  onMilestone,
  onRun,
  childEditorMode,
  profileId,
}: Props) {
  const seed = useMemo(() => lessonSeedCircuit(lesson), [lesson]);

  const [step, setStep] = useState(0);
  const [circuit, setCircuit] = useState<Circuit>(seed);
  const [code, setCode] = useState(lesson.starterCode);
  /* Bloky, nebo kód. Bloky jsou výchozí: mladší děti syntaxe zastaví
     dřív, než pochopí, co program dělá. Obojí se překládá do téhož
     Arduino C a jde do téže kontroly. */
  /* Uložený režim profilu přichází ze serveru, takže se dá vykreslit
     rovnou — bez probliknutí bloků u dítěte, které píše kód. */
  const [mode, setMode] = useState<EditorMode>(childEditorMode ?? "blocks");
  const [blocks, setBlocks] = useState<WorkspaceState>(lesson.blocks.starter);
  const [pushedBlocks, setPushedBlocks] = useState<WorkspaceState | null>(null);
  /* Kód vzniklý z bloků při posledním přepnutí. Když ho dítě upraví,
     přepnutí zpátky na bloky ty úpravy zahodí — bloky kód číst neumí —
     a na to se musí zeptat dřív, než se to stane. */
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [confirmBlocks, setConfirmBlocks] = useState(false);
  const [wiringChecked, setWiringChecked] = useState(false);
  const [hints, setHints] = useState({ wiring: 0, code: 0 });
  /* Úniková cesta z obou kroků. Zaseknout se doteď znamenalo konec lekce:
     nápovědy jednou dojdou a dál nebylo nic. Do postupu se to počítá jednou
     za krok, ne za každé kliknutí — jinak by osm zapojených drátků vypadalo
     jako osm nápověd. */
  const [assisted, setAssisted] = useState({ wiring: false, code: false });
  const [showSolution, setShowSolution] = useState(false);
  /* Obvod poslaný do plochy. Musí to být pokaždé nový objekt — builder si
     obvod drží sám a porovnává reference. */
  const [pushed, setPushed] = useState<Circuit | null>(null);
  const [run, setRun] = useState<LessonRunResult | null>(null);
  const [running, setRunning] = useState(false);
  /* Tlačítka, která dítě právě drží. Simulace se s nimi přepočítá, takže
     stisk je vidět na obvodu okamžitě — a lekce o tlačítku má konečně
     smysl. */
  const [pressed, setPressed] = useState<Set<string>>(new Set());
  /* Hodnoty senzorů (0–1023) podle id součástky. Hýbe jimi slider pod obvodem
     a stejně jako stisk tlačítka se po každé změně přepočítá náhled. */
  const [sensors, setSensors] = useState<Map<string, number>>(new Map());
  const [solved, setSolved] = useState(false);
  /* Rozdělaná práce z minula. Ukazuje se jako nabídka, ne jako skok:
     dřív se rovnou přepnulo na zapojování a dítě, které lekci jen kdysi
     otevřelo, se ocitlo v kroku 3 ze 4 bez zadání a bez seznámení se
     součástkami — a nechápalo proč. */
  const [hasDraft, setHasDraft] = useState(false);
  const partsReady = useWokwiElements();

  const stepHeading = useRef<HTMLHeadingElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const previewColumn = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  /* Poslední kliknutí na „Spustit". Nový objekt pokaždé, takže se posun
     k hlášce stane i při druhém spuštění se stejnou chybou. Stisk tlačítka
     v obvodu ho nemění — viz efekt níž. */
  const [lastRun, setLastRun] = useState<{ passed: boolean } | null>(null);
  const restored = useRef(false);
  /* Milníky, které už jsou nahlášené nebo byly splněné v obnoveném konceptu. */
  const reached = useRef(new Set<LessonMilestone>());
  const attempts = useRef(0);
  const firstStep = useRef(true);

  /* Rozpracovaná lekce z minula.
     Načíst se dá jedině tady: localStorage na serveru není, takže obnovit
     ji přes počáteční hodnotu useState nejde — server by vykreslil
     startovní kód, klient uložený a hydratace by se rozešla. Je to jednorázové
     přečtení vnějšího stavu po připojení, ne řetězení stavů. */
  useEffect(() => {
    const draft = loadDraft(lesson.slug, profileId);
    if (!draft) return;

    restored.current = true;
    for (const m of circuitMilestones(seed, draft.circuit, lesson.wiring)) reached.current.add(m);
    /* eslint-disable react-hooks/set-state-in-effect -- jednorázové přečtení
       vnějšího stavu po připojení, ne řetězení stavů; localStorage na
       serveru není, takže dřív to načíst nejde. */
    setCode(draft.code);
    setCircuit(draft.circuit);
    if (draft.blocks) setBlocks(draft.blocks);
    setHasDraft(true);

    /* „Pokračovat, kde jsi skončil" z lobby (`?pokracovat=1`): dítě už samo
       řeklo, že chce navázat, takže se rovnou otevře krok, ve kterém práci
       nechalo — nabídka nad zadáním by byla zbytečné kliknutí navíc. Bez
       parametru zůstává nabídka (viz `hasDraft`). Krok se odhaduje stejně
       jako v lobby, ať tlačítko vede tam, kam slíbilo. */
    if (new URLSearchParams(window.location.search).get("pokracovat") === "1") {
      const resume = draftStep(lesson, draft);
      if (resume === "wiring") setStep(STEP.WIRING);
      if (resume === "code") setStep(STEP.CODE);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [lesson, profileId, seed]);

  useEffect(() => {
    /* Netknutá lekce se neukládá — jinak by se konceptem stalo i to, že
       ji dítě jen otevřelo a zavřelo. */
    const untouched =
      sameCode(code, lesson.starterCode) && circuit === seed && blocks === lesson.blocks.starter;
    if (!restored.current && untouched) return;
    saveDraft(lesson.slug, { code, circuit, blocks }, profileId);
  }, [lesson.slug, profileId, lesson.starterCode, lesson.blocks.starter, code, circuit, blocks, seed]);

  /* Režim napříč lekcemi: u profilu, jinak v prohlížeči (viz
     `features/blocks/mode.ts`). Prohlížeč se dá číst až po připojení,
     ze stejného důvodu jako koncept výš. */
  useEffect(() => {
    const { mode: initial, adopt } = resolveEditorMode(childEditorMode, readLocalEditorMode());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- jednorázové přečtení localStorage
    setMode(initial);
    if (adopt) void saveEditorModeAction(adopt);
    /* Jen po připojení: pozdější přepnutí řeší `rememberMode`, a kdyby se
       efekt spustil znovu, přepsal by čerstvou volbu tou ze serveru. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function rememberMode(next: EditorMode) {
    setMode(next);
    saveEditorMode(next);
    if (childEditorMode !== undefined) void saveEditorModeAction(next);
  }

  const generated = useMemo(() => blocksToArduino(blocks), [blocks]);
  const blockPalette = useMemo(() => paletteFor(lesson.blocks.solution), [lesson.blocks.solution]);
  /* To, co se opravdu spustí. */
  const source = mode === "blocks" ? generated.code : code;
  const codeHints = mode === "blocks" ? lesson.blocks.hints : lesson.codeHints;

  function switchToCode() {
    setGeneratedCode(generated.code);
    setCode(generated.code);
    rememberMode("code");
    setConfirmBlocks(false);
    setRun(null);
  }

  function switchToBlocks(confirmed = false) {
    const edited = !sameCode(code, generatedCode ?? lesson.starterCode);
    if (edited && !confirmed) {
      setConfirmBlocks(true);
      return;
    }
    setConfirmBlocks(false);
    rememberMode("blocks");
    setRun(null);
  }

  /* Po přepnutí kroku se fokus přesune na jeho nadpis. Bez toho zůstane
     na tlačítku, které zmizelo, a kdo jede klávesnicí, se ztratí.

     A rovnou se na ten nadpis odroluje: hlavička lekce je vysoká skoro
     čtyři sta pixelů, takže po přepnutí na zapojování by dítě koukalo na
     titulek a plocha, na které má pracovat, by byla mimo obrazovku. */
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }

    stepHeading.current?.focus({ preventScroll: true });
    /* Až po vykreslení nového kroku. Hned po přepnutí měla stránka ještě
       výšku toho starého, rolovalo se na špatné místo a nadpis kroku
       skončil schovaný pod lepivou hlavičkou. */
    const id = requestAnimationFrame(() =>
      stepHeading.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    return () => cancelAnimationFrame(id);
  }, [step]);

  /* Úspěch a „Mám hotovo" jsou v pravém sloupci pod náhledem a kontrolou,
     na notebooku pod okrajem. Dítě by vidělo konfety, ale ne tlačítko,
     které vede dál.

     Totéž pro neúspěch. Chyba v kódu, zkrat nebo nesplněná kontrola se
     vypíšou pod náhledem obvodu — na notebooku pod okrajem — a dítě
     koukalo na obvod, který nic nedělá, a netušilo proč. Roluje se jen
     tehdy, když hláška opravdu není vidět, a jen o kus (`nearest`).

     Obojí jen po „Spustit" (`lastRun`), ne po stisku tlačítka v obvodu.
     Stisk program přepočítá a výsledek může přeskočit na splněno — dítě,
     které si tlačítko zkoušelo mačkat, pak stránka pokaždé odvezla pryč
     od obvodu, na který se dívalo. */
  useEffect(() => {
    if (!lastRun) return;
    if (lastRun.passed) {
      const id = requestAnimationFrame(() => {
        /* V jednom sloupci (telefon, tablet) by posun na tlačítko odvezl z obrazovky
           svítící LED – tu jedinou věc, kvůli které to celé dítě dělalo.
           Viz `success-scroll.ts`. */
        const oneColumn = !window.matchMedia("(min-width: 1024px)").matches;
        const preview = previewColumn.current;
        const success = successRef.current;
        if (oneColumn && preview && success) {
          /* Kresba LED je ve stínovém DOM; samotný prvek nemá rozměr. */
          const leds = [...preview.querySelectorAll("wokwi-led")].map((led) =>
            (led.shadowRoot?.querySelector("svg") ?? led).getBoundingClientRect().top,
          );
          window.scrollBy({
            top: successScroll({
              previewTop: preview.getBoundingClientRect().top,
              ledTop: leds.length > 0 ? Math.min(...leds) : null,
              buttonBottom: success.getBoundingClientRect().bottom,
              viewportHeight: window.innerHeight,
            }),
            behavior: "smooth",
          });
        }
        /* Tlačítko k dolnímu okraji, ne doprostřed: na notebooku (768 px) pak
           nad ním zbude místo na celý obvod i se svítící LED. */
        else successRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      });
      return () => cancelAnimationFrame(id);
    }
    const id = requestAnimationFrame(() => {
      const first = previewColumn.current?.querySelector<HTMLElement>(".run-feedback");
      if (!first) return;
      const rect = first.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        first.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [lastRun]);

  const wiring = useMemo(() => checkWiring(circuit, lesson.wiring), [circuit, lesson.wiring]);

  /* Zapojení rozložené na kroky. Odškrtává se samo podle obvodu, takže
     dítě smí zapojovat i v jiném pořadí, než navrhujeme. */
  const steps = useMemo(() => wiringSteps(circuit, lesson.wiring), [circuit, lesson.wiring]);
  const step2 = useMemo(() => currentStep(steps), [steps]);

  const player = useFramePlayer(run?.preview ?? NO_FRAMES);
  const buzzer = player.frame?.buzzers.find((b) => b.frequency > 0);
  useBuzzerSound(buzzer?.frequency ?? 0, player.active);

  const milestone = useCallback(
    (step: LessonMilestone) => {
      if (reached.current.has(step)) return;
      reached.current.add(step);
      onEngaged?.();
      onMilestone?.(step);
    },
    [onEngaged, onMilestone],
  );

  const goTo = (next: number) => {
    setStep(next);
    if (next === STEP.WIRING) milestone("wiring_open");
    if (next === STEP.CODE) milestone("program_open");
  };

  const onCircuitChange = useCallback((next: Circuit) => {
    setCircuit(next);
    circuitMilestones(seed, next, lesson.wiring).forEach(milestone);
    /* Změna zapojení zneplatní starý výsledek. Nechat na obrazovce zelené
       fajfky z předchozího obvodu by bylo lhaní. */
    setRun(null);
  }, [seed, lesson.wiring, milestone]);

  /* Dítě se zaseklo: 25 vteřin se v obvodu nic nezměnilo. Pomoc se nabídne
     u kroku, na který se dívá – ne až po čtyřech nápovědách pod plochou. */
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (step !== STEP.WIRING || wiring.ok) return;
    const id = window.setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => {
      window.clearTimeout(id);
      setStuck(false);
    };
  }, [step, circuit, wiring.ok]);

  /* Poslední drátek: karta „Hotovo!“ s tlačítkem dál je nad plochou a na
     nízkém telefonu zůstala schovaná pod hlavičkou. Jen při přechodu na
     hotovo, ne při návratu k už zapojenému obvodu. */
  const wasWired = useRef(wiring.ok);
  useEffect(() => {
    const justWired = wiring.ok && !wasWired.current;
    wasWired.current = wiring.ok;
    if (!justWired || step !== STEP.WIRING) return;
    const id = requestAnimationFrame(() => {
      const next = nextRef.current;
      if (!next || next.offsetParent === null) return;
      const { top, bottom } = next.getBoundingClientRect();
      if (top < HEADER_PX || bottom > window.innerHeight) {
        next.parentElement?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [wiring.ok, step]);

  function revealHint(kind: "wiring" | "code") {
    const shown = hints[kind] + 1;
    setHints({ ...hints, [kind]: shown });
    onHint?.(kind, shown);
  }

  /* Nápovědy došly a dítě pořád neví. Do postupu se to hlásí jako nápověda
     za poslední nápovědou — z toho se v číslech pozná, kde lekce drhne
     natolik, že si na ni sama nestačí. */
  function markAssist(kind: "wiring" | "code", total: number) {
    if (assisted[kind]) return;
    setAssisted({ ...assisted, [kind]: true });
    onHint?.(kind, total + 1);
  }

  /**
   * Jeden krok zapojení za dítě.
   *
   * Jeden, ne celý obvod: na ploše má být vidět, CO přibylo. Další krok
   * pak většinou udělá samo.
   */
  function assistWiring() {
    if (!step2) return;

    const next = applyStep(circuit, step2);
    onCircuitChange(next);
    setPushed(next);
    setWiringChecked(false);
    setRun(null);
    markAssist("wiring", lesson.wiringHints.length);
  }

  function revealSolution() {
    setShowSolution(true);
    markAssist("code", codeHints.length);
  }

  /* Přepočet běhu, když dítě zmáčkne nebo pustí tlačítko. Program se
     pustí znovu s novým stavem obvodu — jinak by stisk nic neudělal. */
  const rerun = useCallback(
    (held: Set<string>, values: Map<string, number>) => {
      setRun((prev) => (prev ? runLessonChecks(lesson, circuit, source, held, values) : prev));
    },
    [lesson, circuit, source],
  );

  const handlePress = useCallback(
    (compId: string, down: boolean) => {
      setPressed((prev) => {
        const next = new Set(prev);
        if (down) next.add(compId);
        else next.delete(compId);
        rerun(next, sensors);
        return next;
      });
    },
    [rerun, sensors],
  );

  /* Slider senzoru: nová hodnota a okamžitý přepočet náhledu. */
  const handleSensor = useCallback(
    (compId: string, value: number) => {
      const next = new Map(sensors);
      next.set(compId, value);
      setSensors(next);
      rerun(pressed, next);
    },
    [sensors, pressed, rerun],
  );

  function handleRun() {
    /* Kontrola je synchronní a u jednoduchého programu doběhne dřív, než
       stihne prohlížeč překreslit — kliknutí by pak vypadalo, že se nic
       nestalo. Krátká prodleva dá tlačítku čas ukázat, že se něco děje. */
    setRunning(true);
    setRun(null);

    window.setTimeout(() => {
      /* Přehrávání spustí sám přehrávač, jakmile dostane nové snímky.
         Volat to odsud by znamenalo sáhnout na stav, který se v tomhle
         renderu ještě nezměnil. */
      const result = runLessonChecks(lesson, circuit, source, pressed, sensors);
      setRun(result);
      setRunning(false);
      setLastRun({ passed: result.passed });
      attempts.current += 1;
      onRun?.({ passed: result.passed, attempt: attempts.current, mode });

      if (result.passed && !solved) {
        setSolved(true);
        clearDraft(lesson.slug, profileId);
        /* Výtvor je to, co dítě právě odevzdalo: aktuální obvod a program
           v režimu, ve kterém ho psalo. Bloky jen v režimu bloků — kód
           z nich se vyrábí, takže v režimu kódu by byly zastaralé. */
        onSolved(hints.wiring + hints.code + Number(assisted.wiring) + Number(assisted.code), {
          circuit,
          code: source,
          ...(mode === "blocks" ? { blocks } : {}),
          mode,
        });
      }
    }, 160);
  }

  const starterProgram = useMemo(
    () => blocksToArduino(lesson.blocks.starter).code,
    [lesson.blocks.starter],
  );

  const toProgram = (
    <Button size="lg" className="animate-glow mt-3" onClick={() => goTo(STEP.CODE)}>
      Napsat program →
    </Button>
  );

  const stuckHelp = stuck ? (
    <div role="status" className="animate-slide-in flex min-w-0 items-center gap-2">
      <span className="hidden font-semibold text-ink sm:inline">Nejde to?</span>
      <Button size="sm" variant="outline" className="px-2! py-0! leading-tight" onClick={assistWiring}>
        <Wand2 className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
        Zapoj tenhle krok za mě
      </Button>
    </div>
  ) : null;

  const firstUnmet = run?.outcomes.find((o) => !o.passed);

  /* Monitor jen tam, kde program vypisuje — nebo kde to lekce chce.
     U LED a tlačítka by to bylo prázdné okno navíc. */
  const usesSerial = /\bSerial\s*\./.test(source) || /\bSerial\s*\./.test(lesson.solution);

  /* Součástky, se kterými se dá při běhu hýbat. Zatím jen tlačítka. */
  const interactive = circuit.comps.filter((c) => c.type === "pushbutton");

  /* Senzory, které mají hodnotu, a jak se jejich slider jmenuje. */
  const analogSensors = circuit.comps.filter(
    (c) => c.type === "photoresistor" || c.type === "potentiometer",
  );

  /* Tahák k příkazům téhle lekce. Vybírá se podle vzorového řešení —
     má obsahovat to, co dítě bude potřebovat, ne to, co už napsalo. */
  const vocabulary = vocabularyFor(lesson.solution);

  return (
    <div
      className="flex flex-col gap-6"
      onClickCapture={(e) => {
        if (isLessonAction(e.target, e.nativeEvent.isTrusted)) onEngaged?.();
      }}
      onKeyDownCapture={(e) => {
        if (isLessonAction(e.target, e.nativeEvent.isTrusted)) onEngaged?.();
      }}
    >
      {/* Odměna za dvacet minut práce. Zelený rámeček je oznámení,
          konfety jsou odměna — a ten rozdíl je přesně to, proč se
          v Duolingu chce pokračovat. */}
      <Celebration active={solved} />

      <Stepper
        steps={lesson.quickStart ? QUICK_STEPS : STEPS}
        current={lesson.quickStart && step > STEP.BRIEF ? step - 1 : step}
        label="Postup lekcí"
        tone="loud"
      />

      {step === STEP.BRIEF && (
        <section className="flex flex-col gap-5">
          {hasDraft && !solved && (
            <div className="animate-slide-in flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary-600 bg-primary-50 px-4 py-3">
              <p className="text-sm font-semibold text-primary-800">
                Z minula tu na tebe čeká{"\u00a0"}rozdělaná práce.
              </p>
              <Button size="sm" variant="outline" onClick={() => goTo(STEP.WIRING)}>
                Pokračovat, kde jsem skončil →
              </Button>
            </div>
          )}

          {/* Cíl lekce je v hlavičce stránky; opakovat ho tady by z něj
              udělalo dvojitý nadpis nad sebou. */}
          <h2 ref={stepHeading} tabIndex={-1} className="heading-3 outline-none">
            Co tě čeká
          </h2>

          {lesson.quickStart && (
            <>
              <p className="lesson-body max-w-prose text-ink-700">{lesson.quickStart}</p>
              <div>
                <Button size="lg" onClick={() => goTo(STEP.WIRING)}>
                  Jdu zapojovat →
                </Button>
              </div>
              {/* Telefon lekci zvládne, ale na počítači se skládá líp. Formulář
                  je na stránce pro rodiče – do dětské obrazovky nepatří. */}
              <p className="text-ink-500 sm:hidden">
                Na počítači se to skládá líp.{" "}
                <Link
                  href="/pro-rodice"
                  className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4"
                >
                  Ať mi rodič pošle odkaz
                </Link>
              </p>
            </>
          )}

          {!lesson.quickStart && (
            <div className="flex flex-col gap-3">
              {lesson.brief.map((paragraph) => (
                <p key={paragraph} className="lesson-body max-w-prose text-ink-700">
                  {paragraph}
                </p>
              ))}
            </div>
          )}

          {lesson.concept && (
            <Card className="border-l-4 border-l-primary-600 p-5">
              <MonoLabel className="mb-2">Nová věc</MonoLabel>
              <h3 className="mb-2 text-lg font-semibold text-ink">{lesson.concept.title}</h3>
              <p className="lesson-body max-w-prose text-ink-500">{lesson.concept.body}</p>
            </Card>
          )}

          {lesson.quickStart ? (
            <PartsIntro parts={["arduino-uno", ...lesson.palette]} ready={partsReady} />
          ) : (
            <div>
              <Button size="lg" onClick={() => setStep(STEP.PARTS)}>
                Jdu na to →
              </Button>
            </div>
          )}
        </section>
      )}

      {step === STEP.PARTS && (
        <section className="flex flex-col gap-5">
          <h2 ref={stepHeading} tabIndex={-1} className="heading-3 outline-none">
            Seznam se se součástkami
          </h2>

          <p className="lesson-body max-w-prose text-ink-500">
            Tohle jsou všechny součástky, které budeš potřebovat. Podívej se na
            ně – za chvíli je budeš skládat dohromady.
          </p>

          <PartsIntro
            parts={["arduino-uno", ...lesson.palette]}
            ready={partsReady}
          />

          <div className="flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setStep(STEP.BRIEF)}>
              ← Zpátky na zadání
            </Button>
            <Button size="lg" onClick={() => goTo(STEP.WIRING)}>
              Jdu zapojovat →
            </Button>
          </div>
        </section>
      )}

      {step === STEP.WIRING && (
        <section className="flex flex-col gap-4">
          <h2 ref={stepHeading} tabIndex={-1} className="heading-3 outline-none">
            Zapoj obvod
          </h2>

          {/* Aktuální krok těsně nad plochou, celý seznam až pod ní. Celý
              průvodce nahoře plochu vytlačil z obrazovky a dítě pak rolovalo
              mezi tím, CO má udělat, a tím, KDE to má udělat. */}
          <CurrentStep
            steps={steps}
            current={step2}
            next={<div ref={nextRef} className="lg:hidden">{toProgram}</div>}
            help={stuckHelp}
          />

          {/* Na širší obrazovce postup a tlačítka vedle plochy, ne pod ní.
              Na notebooku s výškou 750 px byl pod 560px plochou schovaný
              celý postup i jediné tlačítko, které vede dál — dítě
              zapojilo obvod a nevidělo, co teď. */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <CircuitBuilder
              palette={lesson.palette}
              initialCircuit={circuit}
              onChange={onCircuitChange}
              /* Piny aktuálního kroku blikají, takže je vidět, kam kliknout.
                 Bez toho je plocha les stejných teček. */
              highlightPins={step2?.pins}
              /* Krok „polož součástku" rozsvítí tu správnou kartičku
                 v paletě, ať ji dítě nehledá podle názvu. */
              suggested={step2?.place ?? null}
              showPins
              /* Vyšší než jinde: v tomhle kroku se do plochy míří prstem
                 a čím větší je, tím větší jsou rozestupy mezi nožičkami.
                 Kdo chce ještě víc místa, roztáhne si ji přes celou
                 obrazovku — návod pojede s ním. */
              height={520}
              toolbar={<CurrentStep steps={steps} current={step2} next={toProgram} help={stuckHelp} />}
              pushCircuit={pushed}
              resetTo={seed}
              onReset={() => {
                setWiringChecked(false);
                setRun(null);
              }}
            />

            <div className="flex flex-col gap-4">
              {/* Jedno amber tlačítko, a to to, které vede dál. Dokud obvod
                  nesedí, je to kontrola; jakmile sedí, „Napsat program". Dvě
                  amber tlačítka vedle sebe dítěti neříkají, kam kliknout. */}
              {wiring.ok ? (
                /* Na úzké obrazovce je tlačítko přímo v kartě „Hotovo!“. */
                <div className="hidden lg:block">
                  <Button
                    size="lg"
                    fullWidth
                    className="animate-glow"
                    onClick={() => goTo(STEP.CODE)}
                  >
                    Napsat program →
                  </Button>
                </div>
              ) : (
                /* Dokud zbývají kroky, není kontrola to hlavní — hlavní je
                   další krok návodu (amber kartička v paletě, blikající
                   piny). Amber dostane, až dítě projde všechny kroky
                   a obvod pořád nesedí. */
                <Button
                  size="lg"
                  fullWidth
                  variant={step2 ? "outline" : "primary"}
                  onClick={() => setWiringChecked(true)}
                >
                  Zkontrolovat zapojení
                </Button>
              )}

              {wiringChecked && !wiring.ok && wiring.issues[0] && (
                /* Jedna hláška, ne seznam. Pět chyb naráz je pro dítě totéž
                   jako „všechno je špatně". */
                <Alert tone="warning" title="Ještě něco chybí">
                  {wiring.issues[0].hint}
                </Alert>
              )}

              {hints.wiring > 0 && (
                <HintList hints={lesson.wiringHints.slice(0, hints.wiring)} />
              )}

              {hints.wiring < lesson.wiringHints.length && (
                <Button variant="outline" onClick={() => revealHint("wiring")}>
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  {hints.wiring === 0 ? "Nevím si rady" : "Poradit víc"}
                </Button>
              )}

              {/* Nápovědy došly. Bez tohohle končí lekce tady: tlačítko
                  „Napsat program" se objeví teprve, když zapojení sedí. */}
              {hints.wiring >= lesson.wiringHints.length && step2 && !stuck && (
                <Button variant="outline" onClick={assistWiring}>
                  <Wand2 className="h-4 w-4" aria-hidden="true" />
                  Zapoj tenhle krok za mě
                </Button>
              )}

              <StepList steps={steps} current={step2} />

            </div>
          </div>

          <div>
            <Button
              variant="ghost"
              onClick={() => setStep(lesson.quickStart ? STEP.BRIEF : STEP.PARTS)}
            >
              {lesson.quickStart ? "← Zpátky na zadání" : "← Zpátky k součástkám"}
            </Button>
          </div>
        </section>
      )}

      {step === STEP.CODE && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 ref={stepHeading} tabIndex={-1} className="heading-3 outline-none">
              {mode === "blocks" ? "Poskládej program" : "Napiš program"}
            </h2>

            {/* Přepínač je vidět vždycky. Kdo bloky nepotřebuje, nemá je
                hledat v nastavení; kdo s kódem nezvládá, má kam utéct. */}
            <div
              role="group"
              aria-label="Jak chceš programovat"
              className="inline-flex rounded-md border border-ink bg-paper p-1"
            >
              <button
                type="button"
                aria-pressed={mode === "blocks"}
                onClick={() => mode !== "blocks" && switchToBlocks()}
                className={`inline-flex min-h-11 items-center gap-2 rounded px-4 font-semibold transition-colors ${
                  mode === "blocks" ? "bg-ink text-paper" : "text-ink-500 hover:text-ink"
                }`}
              >
                <Puzzle className="h-4 w-4" aria-hidden="true" />
                Bloky
              </button>
              <button
                type="button"
                aria-pressed={mode === "code"}
                onClick={() => mode !== "code" && switchToCode()}
                className={`inline-flex min-h-11 items-center gap-2 rounded px-4 font-semibold transition-colors ${
                  mode === "code" ? "bg-ink text-paper" : "text-ink-500 hover:text-ink"
                }`}
              >
                <Braces className="h-4 w-4" aria-hidden="true" />
                Kód
              </button>
            </div>
          </div>

          {confirmBlocks && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-cta-600 bg-cta-50 px-4 py-3"
            >
              <p className="max-w-prose leading-relaxed text-ink">
                Upravený kód bloky přečíst neumí. V blocích budeš pokračovat od toho, co v nich
                bylo předtím, a úpravy kódu se ztratí.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setConfirmBlocks(false)}>
                  Zůstat u kódu
                </Button>
                <Button size="sm" variant="secondary" onClick={() => switchToBlocks(true)}>
                  Přepnout na bloky
                </Button>
              </div>
            </div>
          )}

          {/* Úkol vpravo nad náhledem, editor vlevo přes oba řádky. Nad
              editorem by karta odsunula bloky pod okraj obrazovky; na
              mobilu (jeden sloupec) zůstává úkol první, jak má. */}
          <div
            /* Sloupce minmax(0, …): implicitní sloupec `auto` rostl podle
               nejširšího nezalomitelného textu (sériový monitor) a stránka
               byla na 390px telefonu široká 420 px. */
            className={`grid grid-cols-[minmax(0,1fr)] gap-4 lg:items-start ${
              mode === "blocks"
                ? "lg:grid-cols-[minmax(0,1fr)_22rem]"
                : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            }`}
          >
            <div className="lg:col-start-2 lg:row-start-1">
              <TaskCard lesson={lesson} mode={mode} />
            </div>

            <div className="flex flex-col gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
              {mode === "code" && vocabulary.length > 0 && (
                <div className="rounded-md border border-ink/15 bg-paper-soft p-4">
                  <p className="mb-3 font-display text-lg font-semibold">
                    Tahák – příkazy téhle lekce
                  </p>
                  <dl className="flex flex-col gap-3">
                    {vocabulary.map((entry) => (
                      <div key={entry.needle} className="leading-snug">
                        <dt className="inline rounded-sm bg-ink px-1.5 py-0.5 font-mono text-sm text-paper">
                          {entry.syntax}
                        </dt>{" "}
                        <dd className="mt-1 inline text-ink-500">{entry.what}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Spustit nad editorem, ne pod ním: pod dlouhým programem
                 bylo tlačítko za okrajem obrazovky a dítě psalo, ale nevědělo,
                 čím to pustit. */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Po úspěchu přebírá amber „Mám hotovo" — spustit znovu jde
                    pořád, ale už to není to hlavní, co má dítě udělat. */}
                <Button
                  size="lg"
                  variant={run?.passed ? "outline" : "primary"}
                  onClick={handleRun}
                  loading={running}
                  disabled={running}
                >
                  {!running && <Play className="h-5 w-5" aria-hidden="true" />}
                  {running ? "Spouštím…" : run?.passed ? "Spustit znovu" : "Spustit"}
                </Button>

                {/* Ustálený program se neanimuje, ale může pípat pořád —
                    i ten se musí dát umlčet. */}
                {(player.playing || (player.active && buzzer)) && (
                  <Button variant="ghost" onClick={player.stop}>
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    Zastavit
                  </Button>
                )}

                {hints.code < codeHints.length && (
                  <Button size="sm" variant="outline" onClick={() => revealHint("code")}>
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                    {hints.code === 0 ? "Nevím si rady" : "Poradit víc"}
                  </Button>
                )}

                {/* Poslední východisko. Do téhle chvíle dítě prošlo všechny
                    nápovědy — teprve teď je to opravdu slepá ulička. */}
                {hints.code >= codeHints.length && !showSolution && (
                  <Button size="sm" variant="outline" onClick={revealSolution}>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Ukázat řešení
                  </Button>
                )}
              </div>

              {mode === "blocks" ? (
                <>
                  <BlockEditor
                    initial={blocks}
                    palette={blockPalette}
                    pushState={pushedBlocks}
                    onChange={(next) => {
                      setBlocks(next);
                      setRun(null);
                      /* Editor hlásí i načtení výchozích bloků; to není úprava. */
                      if (blocksToArduino(next).code !== starterProgram) milestone("program_edited");
                    }}
                    height={480}
                  />

                  {/* Bloky mimo program nic nedělají — a dítě, které je
                      nechalo ležet vedle, nechápe, proč se nic neděje. */}
                  {generated.loose > 0 && (
                    <p className="rounded-md border-l-4 border-cta-600 bg-cta-50 px-3 py-2 leading-relaxed text-ink-700">
                      {generated.loose === 1 ? "Jeden blok leží" : "Některé bloky leží"} mimo
                      program, takže nic {generated.loose === 1 ? "nedělá" : "nedělají"}. Připoj{" "}
                      {generated.loose === 1 ? "ho" : "je"} do „na začátku jednou“ nebo „pak
                      pořád dokola“.
                    </p>
                  )}

                  {/* Most ke kódu. Dítě vidí, co jeho bloky znamenají, a až
                      přepne na kód, nebude to skok do neznáma. */}
                  <details className="group rounded-md border border-ink/15 bg-paper">
                    <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold text-ink-700">
                      Takhle to vypadá v kódu
                    </summary>
                    <div className="border-t border-ink/10 p-3">
                      <CodeView code={generated.code} />
                    </div>
                  </details>
                </>
              ) : (
                <CodeEditor
                  value={code}
                  onChange={(next) => {
                    setCode(next);
                    setRun(null);
                    milestone("program_edited");
                  }}
                  /* Chyba překladu i příkaz schovaný v komentáři ukazují na
                     řádek. Bez toho musí dítě hledat „řádek 6" očima. */
                  markedLine={run?.error?.line ?? run?.silent?.line ?? null}
                />
              )}

              {hints.code > 0 && <HintList hints={codeHints.slice(0, hints.code)} />}

              {showSolution && mode === "blocks" && (
                <Card className="p-4">
                  <MonoLabel className="mb-3">Řešení</MonoLabel>
                  <p className="leading-relaxed text-ink-700">
                    Řešení ti poskládáme do bloků. Spustit ho je na tobě – a mrkni, čím se liší
                    od toho, co máš teď.
                  </p>
                  <div className="mt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        /* Nový objekt pokaždé — editor porovnává reference. */
                        const next = structuredClone(lesson.blocks.solution);
                        setBlocks(next);
                        setPushedBlocks(next);
                        setRun(null);
                      }}
                    >
                      Poskládat řešení do bloků
                    </Button>
                  </div>
                </Card>
              )}

              {showSolution && mode === "code" && (
                <Card className="p-4">
                  <MonoLabel className="mb-3">Řešení</MonoLabel>

                  <CodeView code={lesson.solution} />

                  <p className="mt-3 text-sm leading-relaxed text-ink-500">
                    Přepiš si to, nebo si to nech vložit. Spustit to je na tobě –
                    a mrkni, čím se to liší od toho, co máš teď.
                  </p>

                  <div className="mt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCode(lesson.solution);
                        setRun(null);
                      }}
                    >
                      Vložit do editoru
                    </Button>
                  </div>
                </Card>
              )}
            </div>

            <div ref={previewColumn} className="flex flex-col gap-3 lg:col-start-2 lg:row-start-2">
              {/* Tady se obvod už jen ukazuje. Kdo potřebuje zapojení
                  změnit, vrátí se o krok zpátky — jinak by se dalo
                  nedopatřením přetáhnout drátek při sledování běhu. */}
              <CircuitBuilder
                palette={lesson.palette}
                initialCircuit={circuit}
                onChange={onCircuitChange}
                frame={player.frame}
                pressed={pressed}
                onPress={handlePress}
                readOnly
                /* Dost velký, aby byla vidět celá LED i celý obvod. Ve
                   třech stech pixelech se obvod ze sedmé lekce nevešel a
                   rozsvícení — to jediné, na co se dítě dívá — bylo
                   za okrajem. */
                height={380}
              />

              {/* Hned pod obvodem, ne až pod jezdcem a kontrolou: na telefonu se
                  jinak svítící LED a „Mám hotovo“ nevešly na jednu obrazovku. */}
              {run?.passed && (
                <div ref={successRef} className="flex scroll-mb-3 flex-col gap-3">
                  <div className="animate-pop">
                    <Alert tone="success" title="Funguje to!">
                      Program dělá přesně to, co má. Podívej se, jak obvod běží –
                      a až se vynadíváš, pojď dál.
                    </Alert>
                  </div>

                  <div>
                    <Button size="lg" className="animate-glow" onClick={onContinue}>
                      Mám hotovo →
                    </Button>
                  </div>
                </div>
              )}

              {/* Bez tohohle dítě netuší, že se dá sáhnout do obvodu — a
                  lekce, která na stisku stojí, mu přijde rozbitá. */}
              {interactive.length > 0 && (
                <p className="rounded-md border border-primary-600 bg-primary-50 px-3 py-2 text-sm leading-relaxed text-primary-800">
                  <Hand className="mr-1.5 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
                  {interactive.length > 1
                    ? "Tlačítka v obvodu si můžeš zmáčknout – podrž je a dívej se, co to udělá."
                    : "Tlačítko v obvodu si můžeš zmáčknout – podrž ho a dívej se, co to udělá."}
                </p>
              )}

              {run?.error && (
                <Alert
                  tone="danger"
                  className="run-feedback"
                  title={
                    mode === "blocks"
                      ? "Program z bloků se nepodařilo spustit"
                      : `Chyba na řádku ${run.error.line}`
                  }
                >
                  {run.error.message}
                </Alert>
              )}

              {analogSensors.length > 0 && (
                <div className="flex flex-col gap-3 rounded-md border border-ink/15 bg-paper-soft px-3 py-3">
                  {analogSensors.map((comp) => {
                    const percent = Math.round(((sensors.get(comp.id) ?? 512) / 1023) * 100);
                    const label = comp.type === "photoresistor" ? "Světlo v místnosti" : "Otočení";
                    return (
                      <label key={comp.id} className="flex flex-col gap-1.5">
                        <span className="text-sm text-ink-700">
                          {label}: <span className="font-mono tabular-nums">{percent} %</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={percent}
                          onChange={(e) =>
                            handleSensor(comp.id, Math.round((Number(e.target.value) / 100) * 1023))
                          }
                          className="w-full accent-primary-600"
                          aria-label={label}
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              {usesSerial && <SerialMonitor lines={player.frame?.serial ?? NO_LINES} ran={run !== null} />}

              {run?.shortCircuit && (
                <Alert tone="danger" title="Zkrat – program se nespustil" className="run-feedback">
                  {run.shortCircuit}
                </Alert>
              )}

              {/* Program zapsal na pin, který není výstup. Skutečná deska by
                  tam nic nezapnula — dítě to má vědět, ne hádat. */}
              {run && run.diagnostics.length > 0 && (
                <Alert tone="warning" title="Program dělá něco jiného, než čekáš" className="run-feedback">
                  <ul className="flex flex-col gap-1.5">
                    {run.diagnostics.map((d) => (
                      <li key={d.pin}>{mode === "blocks" ? d.blockMessage : d.message}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              {/* Program se přeložil a přitom neudělal vůbec nic. Doteď na to
                  nebyla hláška, takže dítě dostalo nápovědu „napiš
                  digitalWrite(led, HIGH)" ve chvíli, kdy tu větu mělo
                  zakomentovanou na obrazovce před sebou. */}
              {run?.silent && (
                <Alert tone="warning" title="Program zatím nic nedělá" className="run-feedback">
                  {mode === "blocks"
                    ? "Bloky patří do „na začátku jednou“ a „pak pořád dokola“ – co leží jinde, nic nedělá."
                    : run.silent.message}
                </Alert>
              )}

              {run && !run.error && !run.shortCircuit && (
                <Card className={firstUnmet ? "run-feedback p-4" : "p-4"}>
                  <MonoLabel className="mb-3">Kontrola</MonoLabel>

                  <ul className="flex flex-col gap-2">
                    {run.outcomes.map((outcome) => (
                      <li key={outcome.label} className="flex items-start gap-2.5 leading-snug">
                        {outcome.passed ? (
                          <Check
                            className="mt-0.5 h-5 w-5 shrink-0 text-trust-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 h-5 w-5 shrink-0 text-ink-300"
                            aria-hidden="true"
                          />
                        )}
                        <span className={outcome.passed ? "text-ink-500" : "text-ink"}>
                          {outcome.label}
                          <span className="sr-only">
                            {outcome.passed ? " – splněno" : " – zatím ne"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  {firstUnmet && !run.silent && (
                    <p className="mt-3 border-t border-ink/10 pt-3 leading-relaxed text-ink-700">
                      {mode === "blocks" ? (firstUnmet.blockHint ?? firstUnmet.hint) : firstUnmet.hint}
                    </p>
                  )}
                </Card>
              )}
            </div>
          </div>

          <div>
            <Button variant="ghost" onClick={() => setStep(STEP.WIRING)}>
              ← Zpátky k zapojení
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Vyžádané nápovědy.
 *
 * Dřív drobný šedý seznam pod tlačítky — přesně ve chvíli, kdy si dítě
 * řeklo o pomoc, dostalo nejhůř čitelný text na obrazovce. Nejnovější
 * nápověda je proto zvýrazněná a velká jako text lekce.
 */
function HintList({ hints }: { hints: string[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {hints.map((hint, i) => {
        const latest = i === hints.length - 1;
        return (
          <li
            key={hint}
            className={`lesson-body flex gap-3 rounded-md border px-4 py-3 ${
              latest
                ? "animate-slide-in border-primary-600 bg-primary-50 text-ink"
                : "border-ink/10 bg-paper text-ink-500"
            }`}
          >
            <Lightbulb
              className={`mt-1 h-5 w-5 shrink-0 ${latest ? "text-primary-600" : "text-ink-300"}`}
              aria-hidden="true"
            />
            <span>{hint}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Co má program dělat.
 *
 * V kódu nese úkol i výchozí kód (komentáře „ÚKOL 1"). V blocích žádné
 * komentáře nejsou — dítě vidělo prázdný program, paletu bloků a nikde
 * větu, co z nich má postavit. Cíl je proto nad editorem v obou režimech,
 * v blocích i s kroky. Nová věc z úvodu lekce je tu znovu po ruce: na ni
 * nápovědy odkazují a dítě ji mezitím zapomnělo.
 */
function TaskCard({ lesson, mode }: { lesson: Lesson; mode: EditorMode }) {
  return (
    <div className="rounded-md border border-ink bg-paper p-4 shadow-hard-sm sm:p-5">
      <p className="mb-1 font-display text-base font-semibold text-primary-700">
        Tvůj úkol
      </p>
      <p className="font-display text-xl font-semibold leading-snug text-ink">
        {lesson.programGoal}
      </p>

      {mode === "blocks" && (
        <ol className="mt-3 flex flex-col gap-2 leading-snug text-ink-700">
          {lesson.blocks.steps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-full bg-ink font-mono text-xs text-paper"
              >
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}

      {lesson.concept && (
        <details className="mt-3 border-t border-ink/10 pt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary-700">
            Připomeň mi: {lesson.concept.title}
          </summary>
          <p className="lesson-body max-w-prose pb-1 text-ink-500">{lesson.concept.body}</p>
        </details>
      )}
    </div>
  );
}
