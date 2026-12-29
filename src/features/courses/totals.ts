import type { CourseOutline } from "./queries";

/**
 * Souhrn za celou učebnu: kolik kurzů, lekcí a minut je opravdu otevřených.
 *
 * Bere se z osnov zveřejněných kurzů (`publishedCourses`), nikdy ze seznamu
 * lekcí v kódu ani plochým součtem publikovaných lekcí: lekce skrytého kurzu
 * mají `is_published = true` dřív, než se zveřejní kurz sám.
 */

const NBSP = "\u00a0";

export interface CourseTotals {
  courses: number;
  lessons: number;
  minutes: number;
}

export function courseTotals(
  outlines: readonly Pick<CourseOutline, "lessons">[],
): CourseTotals {
  const open = outlines
    .map((o) => o.lessons.filter((l) => l.isPublished))
    .filter((lessons) => lessons.length > 0);
  const lessons = open.flat();
  return {
    courses: open.length,
    lessons: lessons.length,
    minutes: lessons.reduce((sum, l) => sum + (l.estimatedMinutes ?? 0), 0),
  };
}

function counted(n: number, one: string, few: string, many: string): string {
  const word = n === 1 ? one : n >= 2 && n <= 4 ? few : many;
  return [n, word].join(NBSP);
}

/** „1 lekce“, „3 lekce“, „12 lekcí“. */
export const lessonsLabel = (n: number) => counted(n, "lekce", "lekce", "lekcí");

/** „1 kurz“, „2 kurzy“, „5 kurzů“. */
export const coursesLabel = (n: number) => counted(n, "kurz", "kurzy", "kurzů");

/**
 * „asi 5 hodin“. Minuty lekcí jsou odhad, proto celé hodiny a „asi“.
 * Pod půl hodiny vrátí null: „asi 0 hodin“ nikomu nic neřekne.
 */
export function hoursLabel(minutes: number): string | null {
  const hours = Math.round(minutes / 60);
  return hours > 0 ? ["asi", counted(hours, "hodina", "hodiny", "hodin")].join(NBSP) : null;
}
