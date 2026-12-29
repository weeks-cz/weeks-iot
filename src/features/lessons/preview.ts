import { COURSES } from "./content";
import type { Lesson } from "./types";

/**
 * Náhled lekce bez databáze.
 *
 * ── Proč to existuje ───────────────────────────────────────────────────────
 * Lekce se na `/kurz/...` otevře, jen když má řádek v databázi (osnova,
 * publikace, id pro postup). Preview nasazení ale míří na TUTÉŽ databázi
 * jako produkce, takže nová lekce se v něm nedá proklikat bez zápisu do
 * produkční databáze – a ten se před schválením nedělá.
 *
 * Náhled proto bere obsah jen z kódu a nic nezapisuje: žádný postup,
 * žádná sbírka, žádné události měření. Na produkci neexistuje.
 */

type Env = Partial<Record<string, string | undefined>>;

/** Náhled smí běžet všude kromě produkčního nasazení na Vercelu. */
export function lessonPreviewAllowed(env: Env = process.env): boolean {
  return env.VERCEL_ENV !== "production";
}

/** Lekce kurzu podle slugů z adresy. Cizí kurz nebo lekce = null. */
export function previewLesson(courseSlug: string, lessonSlug: string): Lesson | null {
  const lessons = Object.hasOwn(COURSES, courseSlug) ? COURSES[courseSlug] : undefined;
  return lessons?.find((l) => l.slug === lessonSlug) ?? null;
}
