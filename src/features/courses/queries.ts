import "server-only";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { COURSES, COURSE_2_SLUG } from "@/features/lessons/content";

/**
 * Osnova kurzu pro veřejné stránky.
 *
 * ── Proč tohle není obyčejný dotaz ─────────────────────────────────────────
 * RLS pouští klientovi jen publikované lekce, a je to tak správně: kdo lekci
 * nemá otevřít, nemá jí ani vidět obsah. Jenže osnova kurzu je marketingový
 * text — návštěvník má vidět, že kurz má sedm lekcí a jak se jmenují, i když
 * je zatím hotová jedna. Bez toho vypadá kurz jako jedna osamocená lekce.
 *
 * Řeší se to tím, že osnovu čte server servisním klientem a **vybírá jen
 * bezpečné sloupce**. `body` se sem záměrně nedostane, takže rozepsaný obsah
 * neuniká ani omylem. Samotné otevření lekce dál hlídá `is_published`
 * v `loadLesson` na stránce lekce.
 */

export interface OutlineLesson {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  orderIndex: number;
  estimatedMinutes: number | null;
  isPublished: boolean;
}

export interface CourseOutline {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  lessons: OutlineLesson[];
  publishedCount: number;
}

export async function getCourseOutline(slug: string): Promise<CourseOutline | null> {
  /* Kurz sám se čte běžným klientem — nepublikovaný kurz nemá mít
     veřejnou stránku vůbec. */
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, slug, title, summary")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!course) return null;

  const service = createServiceClient();
  const { data: lessons } = await service
    .from("lessons")
    /* Výčet sloupců, ne "*". `body` a `video_url` tu nemají co dělat. */
    .select("id, slug, title, summary, order_index, estimated_minutes, is_published")
    .eq("course_id", course.id)
    .order("order_index");

  const mapped: OutlineLesson[] = (lessons ?? []).map((l) => ({
    id: l.id,
    slug: l.slug,
    title: l.title,
    summary: l.summary,
    orderIndex: l.order_index,
    estimatedMinutes: l.estimated_minutes,
    isPublished: l.is_published,
  }));

  return {
    ...course,
    lessons: mapped,
    publishedCount: mapped.filter((l) => l.isPublished).length,
  };
}

/**
 * Osnovy všech zveřejněných kurzů s aspoň jednou otevřenou lekcí, v pořadí
 * registru `COURSES`. Skrytý kurz tu není, i když má lekce publikované.
 * Když se jeden kurz nenačte, ostatní zůstanou.
 */
export async function publishedCourses(): Promise<CourseOutline[]> {
  const outlines = await Promise.all(
    Object.keys(COURSES).map((slug) =>
      getCourseOutline(slug).catch((error: unknown) => {
        console.error(`[courses] osnova kurzu ${slug} se nenačetla`, error);
        return null;
      }),
    ),
  );
  return outlines.filter((o): o is CourseOutline => o !== null && o.publishedCount > 0);
}

/** První lekce, kterou jde otevřít. Cíl tlačítka „Zkusit zdarma". */
export function firstPlayableLesson(outline: CourseOutline | null): OutlineLesson | null {
  return outline?.lessons.find((l) => l.isPublished) ?? null;
}

/**
 * Kurz, který navazuje na daný (kurz 1 → kurz 2). Odkaz se vrátí jen
 * u zveřejněného kurzu s aspoň jednou zveřejněnou lekcí; jinak null a
 * obrazovky zůstanou u dnešního „další kurz chystáme“.
 */
export const FOLLOW_UP_COURSE: Readonly<Record<string, string>> = { iot: COURSE_2_SLUG };

export async function followUpCourse(
  slug: string,
): Promise<{ href: string; title: string } | null> {
  const next = FOLLOW_UP_COURSE[slug];
  if (!next) return null;
  const outline = await getCourseOutline(next);
  return outline && outline.publishedCount > 0
    ? { href: `/kurz/${outline.slug}`, title: outline.title }
    : null;
}

/**
 * Veřejné cesty zveřejněného kurzu pro sitemap: přehled a první lekce
 * (jen ta je indexovaná). Servisním klientem bez cookies, ať jde sitemap
 * vygenerovat i mimo požadavek. Nezveřejněný kurz vrátí prázdno.
 */
export async function publicCoursePaths(slug: string): Promise<string[]> {
  const service = createServiceClient();
  const { data: course } = await service
    .from("courses")
    .select("id, slug")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (!course) return [];
  const { data: first } = await service
    .from("lessons")
    .select("slug")
    .eq("course_id", course.id)
    .eq("is_published", true)
    .order("order_index")
    .limit(1)
    .maybeSingle();
  return first ? [`/kurz/${course.slug}/`, `/kurz/${course.slug}/${first.slug}/`] : [];
}
