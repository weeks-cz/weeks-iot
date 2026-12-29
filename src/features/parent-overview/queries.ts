import "server-only";
import { childBuilds, collectionItems, type SavedBuild } from "@/features/collection/queries";
import { getCourseOutline } from "@/features/courses/queries";
import { COURSES } from "@/features/lessons/content";
import { coursePath } from "@/features/lobby/model";
import { createClient } from "@/lib/supabase/server";
import { childOverview, type ChildOverview, type OverviewCourseInput } from "./model";

/**
 * Přehledy všech profilů účtu, klíčované id profilu.
 *
 * `null` = postup nebo osnova se nenačetly. Prázdný přehled by v tu chvíli
 * tvrdil „ještě nemá hotovou lekci“ o dítěti, které jich má devět.
 * Výrobky jsou doplněk: když selžou, kreslí se vzorové zapojení.
 *
 * Id profilů musí pocházet z `getChildren` přihlášeného rodiče: výtvory čte
 * servisní klient a vlastnictví tu nikdo znovu neověřuje. Postup jde běžným
 * klientem, takže ho navíc hlídá RLS.
 */
export async function loadChildOverviews(
  childIds: readonly string[],
): Promise<Map<string, ChildOverview | null>> {
  if (childIds.length === 0) return new Map();
  const failed = () => new Map(childIds.map((id) => [id, null] as const));

  try {
    const supabase = await createClient();
    const [outlines, { data: rows, error }] = await Promise.all([
      /* Nezveřejněný kurz vrátí null a v přehledu prostě není. */
      Promise.all(Object.keys(COURSES).map((slug) => getCourseOutline(slug))),
      supabase
        .from("progress")
        .select("child_id, lesson_id, started_at, completed_at")
        .in("child_id", [...childIds]),
    ]);
    if (error) throw error;

    const courses: OverviewCourseInput[] = outlines.flatMap((o) =>
      o ? [{ slug: o.slug, title: o.title, lessons: o.lessons.filter((l) => l.isPublished) }] : [],
    );
    if (!courses.some((c) => c.lessons.length > 0)) {
      throw new Error("žádný zveřejněný kurz");
    }

    const entries = await Promise.all(
      childIds.map(async (childId) => {
        const progress = (rows ?? [])
          .filter((r) => r.child_id === childId)
          .map((r) => ({
            lessonId: r.lesson_id,
            startedAt: r.started_at,
            completedAt: r.completed_at,
          }));
        const doneIds = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId));

        const items = await Promise.all(
          courses.map(async (course) => {
            const done = new Set(course.lessons.filter((l) => doneIds.has(l.id)).map((l) => l.slug));
            if (done.size === 0) return [];
            const builds = await childBuilds(childId, course.slug).catch((err: unknown) => {
              console.error("[prehled] výtvory se nenačetly", err);
              return new Map<string, SavedBuild>();
            });
            return collectionItems(coursePath([...course.lessons], done), builds);
          }),
        );

        return [childId, childOverview({ courses, progress, builds: items.flat() })] as const;
      }),
    );
    return new Map(entries);
  } catch (err) {
    console.error("[prehled] postup se nenačetl", err);
    return failed();
  }
}
