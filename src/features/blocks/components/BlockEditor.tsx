"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chipLabel } from "../chips";
import { workspaceState } from "../serialize";
import type { BlockState, WorkspaceState } from "../program";

interface Props {
  /** Počáteční bloky. Jen počáteční — editor si stav drží sám. */
  initial: WorkspaceState;
  /** Bloky, které se nabízejí vlevo. */
  palette: BlockState[];
  onChange: (state: WorkspaceState) => void;
  /**
   * Bloky vnucené zvenku (řešení, reset). Použijí se, jakmile dorazí
   * JINÝ objekt — stejné pravidlo jako `pushCircuit` u builderu.
   */
  pushState?: WorkspaceState | null;
  height?: number;
}

type BlocklyModule = typeof import("blockly/core");

let defined = false;

/** Pod touhle šířkou je nabídka bloků řada tlačítek nad programem. */
const NARROW_WIDTH = 560;

/**
 * Editor bloků.
 *
 * Blockly se načítá až tady, v prohlížeči, a jen když dítě bloky opravdu
 * otevře. Má stovky kilobajtů a na kódovém režimu, v zapojování ani na
 * úvodní stránce nemá co dělat. Z téhož důvodu (CodeEditor.tsx) se
 * nepoužívá CodeMirror.
 *
 * Renderer „zelos" je ten, který vypadá jako Scratch: velké kulaté bloky,
 * do kterých se dobře trefuje prstem. Děti ho znají ze školy — nová věc
 * je jen to, co bloky dělají, ne jak se s nimi zachází.
 */
export function BlockEditor({ initial, palette, onChange, pushState, height = 460 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<import("blockly/core").WorkspaceSvg | null>(null);
  const blockly = useRef<BlocklyModule | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const outer = useRef<HTMLDivElement>(null);
  /* Telefon: nabídka Blockly se nedá ovládat prstem (viz `chips.ts`),
     bloky se přidávají klepnutím na tlačítko. Rozhoduje se jednou, podle
     šířky při vytvoření. */
  const [narrow, setNarrow] = useState(false);
  const added = useRef(0);

  /* Callback v refu: editor se kvůli nové funkci od rodiče nemá znovu
     vytvářet — přišlo by dítě o rozdělané bloky. */
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  /* Počáteční stav a paleta se čtou jen při vytvoření. */
  const initialRef = useRef(initial);
  const paletteRef = useRef(palette);

  useEffect(() => {
    let disposed = false;

    (async () => {
      try {
        const [Blockly, cs, { BLOCK_DEFINITIONS }] = await Promise.all([
          import("blockly/core"),
          import("blockly/msg/cs"),
          import("../definitions"),
        ]);
        if (disposed || !host.current) return;

        blockly.current = Blockly;
        Blockly.setLocale(cs as unknown as Record<string, string>);
        if (!defined) {
          Blockly.common.defineBlocksWithJsonArray(
            BLOCK_DEFINITIONS as unknown as object[],
          );
          defined = true;
        }

        const theme = Blockly.Theme.defineTheme("weeks", {
          name: "weeks",
          base: Blockly.Themes.Classic,
          fontStyle: {
            family: "var(--font-instrument), ui-sans-serif, sans-serif",
            weight: "600",
            size: 14,
          },
          componentStyles: {
            workspaceBackgroundColour: "#f4f4ee",
            flyoutBackgroundColour: "#ffffff",
            flyoutOpacity: 1,
            scrollbarColour: "#9da2bc",
          },
        });

        /* Úzká plocha (telefon): bez nabídky Blockly. Svislá zabrala přes 300
           z 358 px a z programu, KAM se bloky přetahují, zbyl třicetipixelový
           proužek. Vodorovná se na dotyku nedala posouvat – tah po bloku ji
           neroluje – a bloky za okrajem nešlo najít. Místo ní jsou bloky
           tlačítka nad programem (vykreslí je tahle komponenta). */
        const narrow = (outer.current?.clientWidth ?? host.current.clientWidth) < NARROW_WIDTH;
        setNarrow(narrow);

        /* Přichycení se měří v jednotkách plochy, takže na zmenšených blocích
           vychází v pixelech menší – a prst míří hůř než myš. */
        if (narrow) {
          Blockly.config.snapRadius = 40;
          Blockly.config.connectingSnapRadius = 40;
        }

        const ws = Blockly.inject(host.current, {
          toolbox: narrow
            ? undefined
            : {
                kind: "flyoutToolbox",
                contents: paletteRef.current.map((b) => ({ kind: "block", ...b })),
              },
          /* Ikony (zoom, koš, šipky) ze svého serveru. Výchozí adresa je
             blockly-demo.appspot.com a tu CSP učebny nepustí — ikony pak
             byly rozbité čtverečky. */
          media: "/blockly/",
          renderer: "zelos",
          theme,
          trashcan: true,
          /* Koš jen maže, obsah se z něj nevybírá. S obsahem by měl vlastní
             nabídku a její prázdný neviditelný posuvník ležel na dotyku přes
             levý horní roh palety: prst chytil jeho místo bloku. */
          maxTrashcanContents: 0,
          sounds: false,
          /* Bloky se srovnávají do mřížky — plocha pak nevypadá jako nepořádek. */
          grid: { spacing: 24, length: 2, colour: "#d9dbe6", snap: true },
          zoom: { controls: true, wheel: false, startScale: narrow ? 0.7 : 0.8, maxScale: 1.6, minScale: 0.5 },
          move: { scrollbars: true, drag: true, wheel: true },
        });
        workspace.current = ws;

        Blockly.serialization.workspaces.load(
          initialRef.current as unknown as object,
          ws,
        );

        ws.addChangeListener((event) => {
          if (event.isUiEvent) return;
          onChangeRef.current(workspaceState(Blockly, ws));
        });

        setReady(true);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      workspace.current?.dispose();
      workspace.current = null;
    };
  }, []);

  /* Vnucený stav zvenku. */
  const lastPushed = useRef(pushState);
  useEffect(() => {
    if (!ready || !pushState || pushState === lastPushed.current) return;
    lastPushed.current = pushState;
    const ws = workspace.current;
    const Blockly = blockly.current;
    if (!ws || !Blockly) return;
    Blockly.serialization.workspaces.load(pushState as unknown as object, ws);
  }, [pushState, ready]);

  /* Klepnutí na tlačítko bloku (telefon): blok se objeví ve spodní části
     viditelné plochy, kde nepřekáží programu nahoře, a dítě ho prstem
     dotáhne na místo. Další se položí o kus vedle. Blok se NEvybírá: výběr
     v Blockly bere fokus a stránka pod prstem poskočila. */
  const addBlock = useCallback((block: BlockState) => {
    const ws = workspace.current;
    const Blockly = blockly.current;
    if (!ws || !Blockly) return;
    const view = ws.getMetricsManager().getViewMetrics(true);
    const n = added.current++ % 4;
    const y = view.top + Math.max(view.height * 0.6, view.height - 140) + n * 16;
    const placed = Blockly.serialization.blocks.append(
      {
        ...block,
        x: view.left + 16 + n * 12,
        y,
      } as unknown as Parameters<typeof Blockly.serialization.blocks.append>[0],
      ws,
    ) as import("blockly/core").BlockSvg;
    /* Blok se objeví ve spodní části plochy a ta je na telefonu pod okrajem:
       po klepnutí by se zdánlivě nic nestalo. Stránka se posune jen tehdy,
       když blok vidět není, a jen o kousek, který chybí – nabídka pak
       zůstane co nejblíž. Rozměr má blok až po vykreslení. */
    void Blockly.renderManagement.finishQueuedRenders().then(() => {
      if (placed.isDisposed()) return;
      /* Vysoký blok („když“) by spodkem přetekl přes okraj plochy. */
      const over = y + placed.getHeightWidth().height + 16 - (view.top + view.height);
      if (over > 0) placed.moveBy(0, -over);
      const { bottom } = placed.getSvgRoot().getBoundingClientRect();
      const missing = bottom + 16 - window.innerHeight;
      if (missing > 0) window.scrollBy({ top: missing, behavior: "smooth" });
    });
  }, []);

  /* Blockly si velikost neměří samo — po změně rozložení (lg sloupce,
     rozbalený panel s kódem) by plocha zůstala useknutá. */
  useEffect(() => {
    if (!ready || !host.current) return;
    const Blockly = blockly.current;
    const observer = new ResizeObserver(() => {
      if (workspace.current && Blockly) Blockly.svgResize(workspace.current);
    });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [ready]);

  return (
    <div
      ref={outer}
      className="relative flex flex-col overflow-hidden rounded-lg border border-ink/15 bg-paper-soft"
      /* Na telefonu jsou nad programem tlačítka bloků: plocha programu si
         nechá celou výšku a editor naroste o ně. */
      style={narrow ? undefined : { height }}
    >
      {narrow && ready && (
        <div className="shrink-0 border-b border-ink/10 bg-paper px-2 py-2">
          <p className="mb-1.5 px-1 text-xs leading-snug text-ink-500">
            Klepni na blok – objeví se dole v programu. Pak ho prstem dotáhni na místo.
          </p>
          <ul className="flex flex-wrap gap-1.5" aria-label="Bloky">
            {palette.map((block, i) => (
              <li key={`${block.type}-${i}`}>
                <ChipButton onActivate={() => addBlock(block)}>{chipLabel(block)}</ChipButton>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div
        ref={host}
        className="relative min-h-0 flex-1"
        style={narrow ? { height, flex: "none" } : undefined}
      />
      {!ready && !failed && (
        <div className="absolute inset-0 grid place-items-center">
          <p className="text-ink-500">Načítám bloky…</p>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <p className="text-ink-700">
            Bloky se nepodařilo načíst. Obnov stránku, nebo přepni na psaní kódu.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Tlačítko bloku v nabídce na telefonu.
 *
 * Jedná na `pointerup`, ne na `click`: v emulaci dotyku se po tahu bloku
 * puštěném bez zastavení `click` dalšího klepnutí ztrácel a blok se
 * neobjevil. Na skutečném zařízení neověřeno; `pointerup` nic nestojí.
 * Klávesnice jde přes `click` (`detail === 0`).
 */
function ChipButton({ onActivate, children }: { onActivate: () => void; children: React.ReactNode }) {
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        down.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const start = down.current;
        down.current = null;
        if (!start || start.id !== e.pointerId) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) return;
        onActivate();
      }}
      onPointerCancel={() => {
        down.current = null;
      }}
      onClick={(e) => {
        if (e.detail === 0) onActivate();
      }}
      className="min-h-11 rounded-md border border-ink/20 bg-paper-soft px-2.5 text-left text-sm font-semibold leading-tight text-ink shadow-hard-sm active:translate-y-px"
    >
      {children}
    </button>
  );
}
