import type { Circuit } from "@/features/circuit/types";
import { checkWiring, type WiringSpec } from "@/features/circuit/wiring-check";

/**
 * Milníky průchodu lekcí pro měření (`lesson_step`).
 *
 * Mezi otevřením lekce a dokončením dřív nebylo nic než nápovědy, takže se
 * nedalo poznat, jestli dítě odpadlo u úvodu, u součástek, u drátků, nebo
 * u programu. Názvy jsou stabilní, stejně jako názvy událostí.
 */
export type LessonMilestone =
  | "wiring_open"
  | "part_placed"
  | "wire_first"
  | "wiring_done"
  | "program_open"
  | "program_edited";

/** Které milníky obvod splňuje. `seed` je obvod, se kterým lekce začíná. */
export function circuitMilestones(
  seed: Circuit,
  circuit: Circuit,
  spec: WiringSpec,
): LessonMilestone[] {
  const out: LessonMilestone[] = [];
  if (circuit.comps.length > seed.comps.length) out.push("part_placed");
  if (circuit.wires.length > seed.wires.length) out.push("wire_first");
  if (out.length > 0 && checkWiring(circuit, spec).ok) out.push("wiring_done");
  return out;
}

/**
 * Prvky, na kterých klepnutí znamená práci s lekcí, ne čtení. Odkazy ne:
 * vedou z lekce pryč (telefon → stránka pro rodiče) a odchod není začátek.
 */
const WORKING = "button, summary, input, textarea, [data-lesson-surface], .injectionDiv";

/**
 * Je tohle první skutečná akce v lekci?
 *
 * `trusted` = událost vyvolal člověk (nebo ovladač prohlížeče), ne skript
 * stránky. Klepnutí do textu a rolování se nepočítají.
 */
export function isLessonAction(target: unknown, trusted: boolean): boolean {
  if (!trusted) return false;
  const el = target as { closest?: (selector: string) => unknown } | null;
  return Boolean(el?.closest?.(WORKING));
}
