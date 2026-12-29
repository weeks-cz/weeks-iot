import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { publicCoursePaths } from "@/features/courses/queries";
import { COURSE_2_SLUG } from "@/features/lessons/content";

/**
 * Indexovatelné stránky. Kurz a jeho první lekce jsou jediné, co se
 * veřejně nabízí bez účtu; ostatní lekce mají noindex (viz
 * `kurz/[slug]/[lekce]/page.tsx`), takže do mapy nepatří.
 *
 * Kurz 1 je napevno. Kurz 2 se přidá sám, až bude zveřejněný – mapa se
 * proto obnovuje jednou za hodinu a při nedostupné databázi zůstane jen
 * pevný seznam.
 */
const PUBLIC_PATHS = [
  "/",
  "/ochrana-udaju/",
  "/podminky/",
  "/pro-ucitele/",
  "/kurz/iot/",
  "/kurz/iot/rozsvit-ledku/",
];

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const extra = await publicCoursePaths(COURSE_2_SLUG).catch((error: unknown) => {
    console.error("[sitemap] kurz 2 se nenačetl", error);
    return [] as string[];
  });
  return [...PUBLIC_PATHS, ...extra].map((path) => ({
    url: `${SITE.url}${path}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
