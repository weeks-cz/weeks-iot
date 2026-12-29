import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Kurz 3 je v kódu a (po migraci 017) i v databázi, ale nezveřejněný.
 * Dokud ho nikdo nezveřejní, nesmí být vidět nikde.
 *
 * Databáze je tu v paměti a chová se jako ta skutečná: běžný klient vidí
 * jen zveřejněné řádky (RLS), servisní klient všechno. Každá obrazovka se
 * tak zkouší svým vlastním dotazem, ne napodobeninou výsledku. Dítě má
 * hotové kurzy 1 a 2 celé, tedy stav, ve kterém by se další kurz nabídl.
 */

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};

function query(rows: Row[]) {
  const q = {
    select: () => q,
    eq: (key: string, value: unknown) => query(rows.filter((r) => r[key] === value)),
    in: (key: string, values: unknown[]) => query(rows.filter((r) => values.includes(r[key]))),
    order: (key: string) =>
      query([...rows].sort((a, b) => (Number(a[key]) || 0) - (Number(b[key]) || 0))),
    limit: (n: number) => query(rows.slice(0, n)),
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (done: (r: { data: Row[]; error: null }) => unknown) => done({ data: rows, error: null }),
  };
  return q;
}

const client = (service: boolean) => ({
  from: (table: string) => {
    const rows = db[table] ?? [];
    const guarded = table === "courses" || table === "lessons";
    return query(guarded && !service ? rows.filter((r) => r.is_published) : rows);
  },
  auth: { getUser: async () => ({ data: { user: null } }) },
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => client(false),
  createServiceClient: () => client(true),
}));
vi.mock("@/features/camp/parent-offer", () => ({ parentCampOffer: async () => null }));

import sitemap from "@/app/sitemap";
import HomePage from "@/app/(public)/page";
import CoursePage from "@/app/(public)/kurz/[slug]/page";
import LessonPage from "@/app/(public)/kurz/[slug]/[lekce]/page";
import { followUpCourse, getCourseOutline, publicCoursePaths } from "../queries";
import { COURSES, COURSE_2_SLUG, COURSE_3_SLUG } from "@/features/lessons/content";
import { getLobbyData } from "@/features/lobby/queries";
import { loadChildOverviews } from "@/features/parent-overview/queries";
import { lessonPreviewAllowed } from "@/features/lessons/preview";
import { renderToStaticMarkup } from "react-dom/server";

const FIRST = COURSES[COURSE_3_SLUG]![0]!;

function publish(slug: string, value: boolean) {
  db.courses!.find((c) => c.slug === slug)!.is_published = value;
}

beforeEach(() => {
  db.courses = Object.keys(COURSES).map((slug, i) => ({
    id: `c-${slug}`,
    slug,
    title: `Kurz ${slug}`,
    summary: null,
    order_index: (i + 1) * 10,
    is_published: slug !== COURSE_3_SLUG,
  }));
  /* Lekce kurzu 3 je publikovaná – skrývá ji jen kurz, jako v migraci 017. */
  db.lessons = Object.entries(COURSES).flatMap(([slug, lessons]) =>
    lessons.map((l) => ({
      id: `l-${l.slug}`,
      course_id: `c-${slug}`,
      slug: l.slug,
      title: l.title,
      summary: l.goal,
      order_index: l.order,
      estimated_minutes: l.minutes,
      is_published: true,
    })),
  );
  db.progress = db.lessons
    .filter((l) => l.course_id !== `c-${COURSE_3_SLUG}`)
    .map((l) => ({
      child_id: "dite",
      lesson_id: l.id,
      status: "completed",
      completed_at: "2026-12-01T10:00:00Z",
    }));
  db.projects = [];
});

const course = (slug: string) => CoursePage({ params: Promise.resolve({ slug }) });
const lesson = (slug: string, lekce: string) =>
  LessonPage({ params: Promise.resolve({ slug, lekce }) });
const NOT_FOUND = { digest: expect.stringContaining("404") };

function expectNoTrace(what: string) {
  expect(what).not.toContain(COURSE_3_SLUG);
  expect(what).not.toContain(FIRST.slug);
  expect(what).not.toContain(FIRST.title);
}

describe("nezveřejněný kurz 3", () => {
  it("přímá adresa kurzu i lekce je 404", async () => {
    await expect(course(COURSE_3_SLUG)).rejects.toMatchObject(NOT_FOUND);
    await expect(lesson(COURSE_3_SLUG, FIRST.slug)).rejects.toMatchObject(NOT_FOUND);
    /* Ani přes adresu zveřejněného kurzu. */
    await expect(lesson(COURSE_2_SLUG, FIRST.slug)).rejects.toMatchObject(NOT_FOUND);
  });

  it("test 404 opravdu závisí na zveřejnění", async () => {
    publish(COURSE_3_SLUG, true);
    await expect(course(COURSE_3_SLUG)).resolves.toBeDefined();
    await expect(lesson(COURSE_3_SLUG, FIRST.slug)).resolves.toBeDefined();
  });

  it("osnova ani veřejné cesty ho nevrátí", async () => {
    expect(await getCourseOutline(COURSE_3_SLUG)).toBeNull();
    expect(await publicCoursePaths(COURSE_3_SLUG)).toEqual([]);
  });

  it("úvod a mapa webu ho neznají", async () => {
    const home = renderToStaticMarkup(await HomePage({ searchParams: Promise.resolve({}) }));
    expect(home).toContain(`/kurz/${COURSE_2_SLUG}`);
    expectNoTrace(home);

    const urls = (await sitemap()).map((e) => e.url).join("\n");
    expect(urls).toContain(`/kurz/${COURSE_2_SLUG}/`);
    expectNoTrace(urls);
  });

  it("finále kurzu 2 na něj neodkazuje", async () => {
    expect(await followUpCourse("iot")).toMatchObject({ href: `/kurz/${COURSE_2_SLUG}` });
    expect(await followUpCourse(COURSE_2_SLUG)).toBeNull();
  });

  it("lobby, sbírka a certifikáty dítěte s hotovými kurzy 1 a 2 ho neukážou", async () => {
    const data = await getLobbyData(
      { id: "dite", nick: "Tonda" } as Parameters<typeof getLobbyData>[0],
      "rodic",
    );
    expect(data.nextCourse).toBeNull();
    expect(data.collection.map((c) => c.course.slug)).toEqual(["iot", COURSE_2_SLUG]);
    expect(data.stats).toEqual({ lessons: 12, builds: 12, certificates: 2 });
    expectNoTrace(JSON.stringify(data));
  });

  it("přehled pro rodiče ho vynechá, i když je v COURSES", async () => {
    const overview = (await loadChildOverviews(["dite"])).get("dite");
    expect(overview).toBeTruthy();
    expect(JSON.stringify(overview)).toContain(COURSE_2_SLUG);
    expectNoTrace(JSON.stringify(overview));

    publish(COURSE_3_SLUG, true);
    const after = (await loadChildOverviews(["dite"])).get("dite");
    expect(JSON.stringify(after)).toContain(FIRST.slug);
  });

  /* Kód jde ven dřív než migrace 017: kurz je v COURSES, ale databáze ho nezná. */
  it("bez migrace 017 funguje všechno jako dřív", async () => {
    db.courses = db.courses!.filter((c) => c.slug !== COURSE_3_SLUG);
    db.lessons = db.lessons!.filter((l) => l.course_id !== `c-${COURSE_3_SLUG}`);

    await expect(course(COURSE_3_SLUG)).rejects.toMatchObject(NOT_FOUND);
    await expect(lesson(COURSE_3_SLUG, FIRST.slug)).rejects.toMatchObject(NOT_FOUND);
    expect(await getCourseOutline(COURSE_3_SLUG)).toBeNull();
    expect(await followUpCourse(COURSE_2_SLUG)).toBeNull();

    const home = renderToStaticMarkup(await HomePage({ searchParams: Promise.resolve({}) }));
    expect(home).toContain(`/kurz/${COURSE_2_SLUG}`);
    expectNoTrace(home);
    const urls = (await sitemap()).map((e) => e.url).join("\n");
    expect(urls).toContain(`/kurz/${COURSE_2_SLUG}/`);
    expectNoTrace(urls);

    const data = await getLobbyData(
      { id: "dite", nick: "Tonda" } as Parameters<typeof getLobbyData>[0],
      "rodic",
    );
    expect(data.stats).toEqual({ lessons: 12, builds: 12, certificates: 2 });
    expectNoTrace(JSON.stringify(data));

    const overview = (await loadChildOverviews(["dite"])).get("dite");
    expect(JSON.stringify(overview)).toContain(COURSE_2_SLUG);
    expectNoTrace(JSON.stringify(overview));
  });

  it("náhled lekcí z kódu na produkci neběží", () => {
    expect(lessonPreviewAllowed({ VERCEL_ENV: "production" })).toBe(false);
  });
});
