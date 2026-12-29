import type { Circuit } from "@/features/circuit/types";
import { lessonNote } from "./lesson-notes";

/**
 * Co rodič uvidí o jednom dítěti. Čistá logika bez databáze a bez Reactu.
 *
 * Počítá se jen z publikovaných lekcí, stejně jako certifikát: dokud kurz 2
 * není zveřejněný, přehled o něm mlčí a „hotovo 7 z 7“ je pravda.
 *
 * Schválně tu NENÍ délka lekce ani počet nápověd z `progress`. Délka běží od
 * otevření do dokončení i přes noc, takže „čas učení“ by lhal, a nápovědy by
 * rodič četl jako známku.
 */

export interface OverviewLesson {
  id: string;
  slug: string;
  title: string;
  orderIndex: number;
  estimatedMinutes: number | null;
}

export interface OverviewCourseInput {
  slug: string;
  title: string;
  /** Jen publikované lekce. */
  lessons: readonly OverviewLesson[];
}

export interface OverviewProgress {
  lessonId: string;
  startedAt: string;
  /** null = rozdělaná. */
  completedAt: string | null;
}

/** Podklad pro kartu výrobku – položka z `collectionItems`. */
export interface BuildInput {
  slug: string;
  title: string;
  circuit: Circuit;
  /** Uložený výtvor chybí, kreslí se vzorové zapojení. */
  reference: boolean;
}

export interface OverviewBuild extends BuildInput {
  completedAt: string;
}

export interface OverviewCourse {
  slug: string;
  title: string;
  done: number;
  total: number;
}

export interface OverviewNext {
  slug: string;
  title: string;
  minutes: number | null;
  /** Lekce už je otevřená, jen není hotová. */
  started: boolean;
}

export interface ChildOverview {
  courses: OverviewCourse[];
  done: number;
  total: number;
  lastActivity: { at: string; title: string; completed: boolean } | null;
  /** Od nejnovější hotové lekce. */
  skills: string[];
  /** Od nejnovější hotové lekce. */
  builds: OverviewBuild[];
  /** null = hotové je všechno, co je zveřejněné. */
  next: OverviewNext | null;
}

const byOrder = (a: OverviewLesson, b: OverviewLesson) => a.orderIndex - b.orderIndex;

export function childOverview(input: {
  /** Zveřejněné kurzy v pořadí, v jakém na sebe navazují. */
  courses: readonly OverviewCourseInput[];
  progress: readonly OverviewProgress[];
  builds: readonly BuildInput[];
}): ChildOverview {
  const progressById = new Map(input.progress.map((p) => [p.lessonId, p]));
  const courses = input.courses
    .map((c) => ({ ...c, lessons: [...c.lessons].sort(byOrder) }))
    .filter((c) => c.lessons.length > 0);
  const lessons = courses.flatMap((c) => c.lessons);

  const doneAt = (lesson: OverviewLesson) => progressById.get(lesson.id)?.completedAt ?? null;

  const completed = lessons
    .flatMap((lesson, position) => {
      const at = doneAt(lesson);
      return at ? [{ lesson, at, position }] : [];
    })
    /* Převzatý postup z prohlížeče může mít víc lekcí se stejným časem –
       pak rozhoduje pořadí v kurzu, ať se seznam mezi načteními nemíchá. */
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.position - a.position);

  let lastActivity: ChildOverview["lastActivity"] = null;
  for (const lesson of lessons) {
    const p = progressById.get(lesson.id);
    if (!p) continue;
    const at = p.completedAt ?? p.startedAt;
    if (!lastActivity || Date.parse(at) >= Date.parse(lastActivity.at)) {
      lastActivity = { at, title: lesson.title, completed: p.completedAt !== null };
    }
  }

  const buildBySlug = new Map(input.builds.map((b) => [b.slug, b]));
  const nextLesson = lessons.find((l) => !doneAt(l));

  return {
    courses: courses.map((c) => ({
      slug: c.slug,
      title: c.title,
      done: c.lessons.filter(doneAt).length,
      total: c.lessons.length,
    })),
    done: completed.length,
    total: lessons.length,
    lastActivity,
    skills: completed.flatMap(({ lesson }) => lessonNote(lesson.slug)?.skill ?? []),
    builds: completed.flatMap(({ lesson, at }) => {
      const build = buildBySlug.get(lesson.slug);
      return build ? [{ ...build, completedAt: at }] : [];
    }),
    next: nextLesson
      ? {
          slug: nextLesson.slug,
          title: nextLesson.title,
          minutes: nextLesson.estimatedMinutes,
          started: progressById.has(nextLesson.id),
        }
      : null,
  };
}
