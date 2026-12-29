import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Počty na úvodu a na stránce pro rodiče jdou z databáze, jen ze
 * zveřejněných kurzů. Databáze je v paměti: běžný klient vidí jen
 * zveřejněné řádky (RLS), servisní všechno.
 */
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};

function query(rows: Row[]) {
  const q = {
    select: () => q,
    eq: (key: string, value: unknown) => query(rows.filter((r) => r[key] === value)),
    order: (key: string) => query([...rows].sort((a, b) => Number(a[key]) - Number(b[key]))),
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (done: (r: { data: Row[]; error: null }) => unknown) => done({ data: rows, error: null }),
  };
  return q;
}
const client = (service: boolean) => ({
  from: (table: string) =>
    query((db[table] ?? []).filter((r) => service || r.is_published)),
});
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => client(false),
  createServiceClient: () => client(true),
}));
vi.mock("@/features/device-link/components/DeviceOrder", () => ({ DeviceOrder: () => null }));

import HomePage from "@/app/(public)/page";
import ProRodicePage from "@/app/(public)/pro-rodice/page";
import { COURSES } from "@/features/lessons/content";
import { publishedCourses } from "../queries";
import { coursesLabel, courseTotals, hoursLabel, lessonsLabel } from "../totals";

const OPEN = ["iot", "iot-2"];

beforeEach(() => {
  db.courses = Object.keys(COURSES).map((slug) => ({
    id: `c-${slug}`,
    slug,
    title: `Kurz ${slug}`,
    summary: null,
    is_published: OPEN.includes(slug),
  }));
  /* Lekce jsou publikované vždycky, skrývá je jen kurz – jako v migraci 016. */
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
});

const hide = (slug: string) => {
  db.courses!.find((c) => c.slug === slug)!.is_published = false;
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/ +/g, " ");
const home = async () =>
  renderToStaticMarkup(await HomePage({ searchParams: Promise.resolve({}) }));

describe("počty za celou učebnu", () => {
  it("dva zveřejněné kurzy: 12 lekcí, 300 minut", async () => {
    expect(courseTotals(await publishedCourses())).toEqual({ courses: 2, lessons: 12, minutes: 300 });
  });

  it("skrytý kurz se nepočítá, i když má publikované lekce", async () => {
    hide("iot-2");
    expect(db.lessons!.every((l) => l.is_published)).toBe(true);
    expect(courseTotals(await publishedCourses())).toEqual({ courses: 1, lessons: 7, minutes: 175 });
  });

  it("nepublikovaná lekce se nepočítá a chybějící minuty nevadí", async () => {
    db.lessons!.find((l) => l.slug === "stmivac")!.is_published = false;
    db.lessons!.find((l) => l.slug === "alarm")!.estimated_minutes = null;
    expect(courseTotals(await publishedCourses())).toEqual({ courses: 2, lessons: 11, minutes: 250 });
  });

  it("české tvary drží s číslem pohromadě", () => {
    expect([1, 3, 12].map(lessonsLabel)).toEqual(["1\u00a0lekce", "3\u00a0lekce", "12\u00a0lekcí"]);
    expect([1, 2, 5].map(coursesLabel)).toEqual(["1\u00a0kurz", "2\u00a0kurzy", "5\u00a0kurzů"]);
    expect([0, 60, 125, 175, 300].map(hoursLabel)).toEqual([
      null,
      "asi\u00a01\u00a0hodina",
      "asi\u00a02\u00a0hodiny",
      "asi\u00a03\u00a0hodiny",
      "asi\u00a05\u00a0hodin",
    ]);
  });
});

describe("úvodní stránka", () => {
  it("ukáže oba kurzy, 12 lekcí a odkaz na kurz 2", async () => {
    const html = await home();
    expect(text(html)).toContain("2\u00a0kurzy, 12\u00a0lekcí zdarma");
    expect(text(html)).toContain("Všech 12\u00a0lekcí, bez platební zdi");
    expect(html).toContain('href="/kurz/iot-2"');
    expect(html).toContain('href="/kurz/iot-2/stmivac"');
    expect(html.match(/Začni tady/g)).toHaveLength(1);
  });

  it("bez zveřejněného kurzu 2 mluví jen o kurzu 1", async () => {
    hide("iot-2");
    const html = await home();
    expect(text(html)).toContain("1\u00a0kurz, 7\u00a0lekcí zdarma");
    expect(html).not.toContain("iot-2");
    expect(html).not.toContain(" ze ");
  });

  it("hlavní tlačítko vede do první lekce", async () => {
    expect(await home()).toMatch(/href="\/kurz\/iot\/rozsvit-ledku"[^>]*>Zkusit první lekci/);
  });
});

it("stránka pro rodiče počítá obě části", async () => {
  expect(text(renderToStaticMarkup(await ProRodicePage()))).toContain("12\u00a0lekcí po 20–30\u00a0minutách");
});
