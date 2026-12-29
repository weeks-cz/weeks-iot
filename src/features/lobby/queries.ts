import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ChildSummary } from "@/features/children/queries";
import { getCourseOutline } from "@/features/courses/queries";
import { childBuilds, type SavedBuild } from "@/features/collection/queries";
import { earnedCertificates, type EarnedCertificate } from "@/features/certificates/queries";
import type { CampOffer } from "@/features/camp/offer";
import { parentCampOffer } from "@/features/camp/parent-offer";
import { COURSE_2_SLUG } from "@/features/lessons/content";
import {
  collectionCourses,
  coursePath,
  nextCourseOffer,
  type NextCourse,
  type PathLesson,
} from "./model";

/** Lobby čte jediný kurz, dokud je jediný (návrh §5.2). */
const LOBBY_COURSE = "iot";

/**
 * Kurz, na který lobby ukáže, až je ten její hotový. Nepublikovaný kurz
 * `getCourseOutline` nevrátí, takže odkaz se do zveřejnění neukáže.
 */
const NEXT_COURSE = COURSE_2_SLUG;

export interface LobbyStats {
  lessons: number;
  /** Postavené obvody = hotové lekce, ne řádky v `projects` (návrh §9.3). */
  builds: number;
  certificates: number;
}

/** Jeden kurz ve sbírce: cesta, uložené výtvory a certifikát. */
export interface CollectionCourse {
  course: { slug: string; title: string };
  path: PathLesson[];
  builds: Map<string, SavedBuild>;
  certificate: EarnedCertificate | null;
}

export interface LobbyData {
  course: { slug: string; title: string };
  /** Publikované lekce kurzu. Prázdné, když kurz v databázi chybí. */
  path: PathLesson[];
  builds: Map<string, SavedBuild>;
  certificate: EarnedCertificate | null;
  camp: CampOffer;
  stats: LobbyStats;
  /** Navazující kurz po dokončení tohohle; jinak null. */
  nextCourse: NextCourse | null;
  /** Kurzy ve sbírce (`collectionCourses`): první je vždy kurz lobby. */
  collection: CollectionCourse[];
}

/**
 * Všechno, co lobby dítěte potřebuje, jedním průchodem a paralelně.
 *
 * Hero a mapa cesty stojí jen na osnově a postupu. Sbírka, certifikát
 * a tábor jsou doplňky: když jejich dotaz selže, lobby se vykreslí bez
 * nich (prázdná sbírka se vzory, zamčený certifikát, žádný tábor) —
 * dítě musí vždycky vidět „Pokračovat".
 *
 * `child` dodává `getActiveChild`, který profil dohledal v profilech
 * přihlášeného rodiče, takže `child.id` je ověřené.
 */
export async function getLobbyData(child: ChildSummary, parentId: string): Promise<LobbyData> {
  const supabase = await createClient();

  const [outline, progress, builds, certificates, camp, nextOutline, nextBuilds] = await Promise.all([
    getCourseOutline(LOBBY_COURSE),
    supabase
      .from("progress")
      .select("lesson_id, status")
      .eq("child_id", child.id)
      .eq("status", "completed"),
    childBuilds(child.id, LOBBY_COURSE).catch((error: unknown) => {
      console.error("[lobby] výtvory se nenačetly", error);
      return new Map<string, SavedBuild>();
    }),
    earnedCertificates(child.id, child.nick).catch((error: unknown) => {
      console.error("[lobby] certifikáty se nenačetly", error);
      return [] as EarnedCertificate[];
    }),
    parentCampOffer(parentId).catch((error: unknown) => {
      console.error("[lobby] nabídka tábora se nenačetla", error);
      return null;
    }),
    /* Doplněk: bez něj lobby jen neukáže odkaz na další kurz. */
    getCourseOutline(NEXT_COURSE).catch((error: unknown) => {
      console.error("[lobby] navazující kurz se nenačetl", error);
      return null;
    }),
    /* Výtvory navazujícího kurzu se ukážou, jen když je kurz zveřejněný
       (viz `collectionCourses`); bez nich sbírka kreslí vzorová zapojení. */
    childBuilds(child.id, NEXT_COURSE).catch((error: unknown) => {
      console.error("[lobby] výtvory navazujícího kurzu se nenačetly", error);
      return new Map<string, SavedBuild>();
    }),
  ]);

  /* Bez postupu by hero lhal („Postavíme první obvod?" dítěti, které má
     půl kurzu) — tady je lepší chybová stránka než doplněk bez dat. */
  if (progress.error) throw progress.error;

  const published = (outline?.lessons ?? []).filter((l) => l.isPublished);
  const doneIds = new Set((progress.data ?? []).map((p) => p.lesson_id));
  const completed = new Set(published.filter((l) => doneIds.has(l.id)).map((l) => l.slug));
  const path = coursePath(published, completed);

  const nextPublished = (nextOutline?.lessons ?? []).filter((l) => l.isPublished);
  const nextPath = coursePath(
    nextPublished,
    new Set(nextPublished.filter((l) => doneIds.has(l.id)).map((l) => l.slug)),
  );
  const nextCourse = nextCourseOffer(
    path,
    nextOutline ? { slug: nextOutline.slug, title: nextOutline.title, path: nextPath } : null,
  );

  const course = { slug: outline?.slug ?? LOBBY_COURSE, title: outline?.title ?? "Kurz" };
  const certificate = certificates.find((c) => c.courseSlug === LOBBY_COURSE) ?? null;
  const collection = collectionCourses<CollectionCourse>(
    { course, path, builds, certificate },
    nextOutline && nextPath.length > 0
      ? {
          course: { slug: nextOutline.slug, title: nextOutline.title },
          path: nextPath,
          builds: nextBuilds,
          certificate: certificates.find((c) => c.courseSlug === nextOutline.slug) ?? null,
        }
      : null,
  );

  /* Hotové lekce i obvody ze všech kurzů ve sbírce, ať čísla v lobby
     sedí mezi sebou i s počtem certifikátů. */
  const doneAll = collection.reduce((n, c) => n + c.path.filter((l) => l.done).length, 0);

  return {
    course,
    path,
    builds,
    certificate,
    camp,
    stats: {
      lessons: doneAll,
      builds: doneAll,
      certificates: certificates.length,
    },
    nextCourse,
    collection,
  };
}
