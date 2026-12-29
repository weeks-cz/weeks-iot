import { describe, expect, it } from "vitest";
import type { Circuit } from "@/features/circuit/types";
import { lastActivityLine, lessonsOf, overviewDate, overviewHeadline } from "../copy";
import { childOverview, type OverviewCourseInput } from "../model";

const lesson = (slug: string, orderIndex: number, estimatedMinutes: number | null = 20) => ({
  id: `id-${slug}`,
  slug,
  title: `Lekce ${slug}`,
  orderIndex,
  estimatedMinutes,
});
/* Pořadí v poli je schválně zpřeházené – rozhoduje orderIndex. */
const kurz1: OverviewCourseInput = {
  slug: "iot",
  title: "Kurz 1",
  lessons: [lesson("blikani", 2), lesson("rozsvit-ledku", 1)],
};
const kurz2: OverviewCourseInput = { slug: "iot-2", title: "Kurz 2", lessons: [lesson("stmivac", 1)] };

const done = (slug: string, day: string) => ({
  lessonId: `id-${slug}`,
  startedAt: `${day}T10:00:00Z`,
  completedAt: `${day}T11:00:00Z`,
});
const circuit: Circuit = { comps: [], wires: [] };
const build = (slug: string, reference = false) => ({ slug, title: slug, circuit, reference });
const NOW = new Date("2027-03-01T09:00:00Z");

describe("childOverview", () => {
  it("bez postupu: nula hotových, další je první lekce, nic si nevymýšlí", () => {
    const o = childOverview({ courses: [kurz1, kurz2], progress: [], builds: [] });
    expect(o).toMatchObject({ done: 0, total: 3, lastActivity: null, skills: [], builds: [] });
    expect(o.next).toMatchObject({ slug: "rozsvit-ledku", started: false, minutes: 20 });
  });

  it("počítá po kurzech a řadí od nejnovější hotové", () => {
    const o = childOverview({
      courses: [kurz1, kurz2],
      progress: [done("rozsvit-ledku", "2027-02-01"), done("blikani", "2027-02-03")],
      builds: [build("rozsvit-ledku", true), build("blikani")],
    });
    expect(o.courses.map((c) => [c.done, c.total])).toEqual([
      [2, 2],
      [0, 1],
    ]);
    expect(o.skills[0]).toMatch(/blikat/);
    expect(o.builds.map((b) => [b.slug, b.reference])).toEqual([
      ["blikani", false],
      ["rozsvit-ledku", true],
    ]);
    expect(o.next?.slug).toBe("stmivac");
  });

  it("nezveřejněný kurz se nepočítá, ani když v něm postup je", () => {
    const o = childOverview({
      courses: [kurz1],
      progress: [
        done("rozsvit-ledku", "2027-02-01"),
        done("blikani", "2027-02-03"),
        done("stmivac", "2027-02-09"),
      ],
      builds: [],
    });
    expect(o).toMatchObject({ done: 2, total: 2, next: null });
    expect(o.lastActivity?.title).toBe("Lekce blikani");
  });

  it("přeskočená lekce je další na řadě, i když je hotová pozdější", () => {
    const o = childOverview({
      courses: [kurz1],
      progress: [done("blikani", "2027-02-03")],
      builds: [],
    });
    expect(o.next?.slug).toBe("rozsvit-ledku");
  });

  it("rozdělaná lekce je poslední aktivita, ne hotová lekce", () => {
    const o = childOverview({
      courses: [kurz1],
      progress: [
        done("rozsvit-ledku", "2027-02-01"),
        { lessonId: "id-blikani", startedAt: "2027-02-08T10:00:00Z", completedAt: null },
      ],
      builds: [],
    });
    expect(o.done).toBe(1);
    expect(o.lastActivity).toMatchObject({ title: "Lekce blikani", completed: false });
    expect(o.next).toMatchObject({ slug: "blikani", started: true });
  });

  it("lekce převzaté se stejným časem drží pořadí kurzu", () => {
    const o = childOverview({
      courses: [kurz1],
      progress: [done("blikani", "2027-02-01"), done("rozsvit-ledku", "2027-02-01")],
      builds: [build("rozsvit-ledku"), build("blikani")],
    });
    expect(o.builds.map((b) => b.slug)).toEqual(["blikani", "rozsvit-ledku"]);
    expect(o.lastActivity?.title).toBe("Lekce blikani");
  });
});

describe("texty", () => {
  const base = { done: 0, total: 12, lastActivity: null };
  const started = { at: "2027-02-08T10:00:00Z", title: "Blikání", completed: false };

  it("nadpis pro rodiče i pro účet 15+, bez rodu", () => {
    expect(overviewHeadline({ ...base, done: 9 }, "Tonda", true)).toBe(
      "Tonda má hotovo 9\u00a0z\u00a012\u00a0lekcí",
    );
    expect(overviewHeadline({ ...base, done: 9 }, "Tonda", false)).toMatch(/^Máš hotovo/);
    expect(overviewHeadline({ ...base, done: 12 }, "Tonda", true)).toBe("Tonda má hotové všechny lekce");
    expect(overviewHeadline(base, "Tonda", true)).toBe("Tonda ještě nemá hotovou lekci");
    expect(overviewHeadline({ ...base, lastActivity: started }, "Tonda", true)).toBe(
      "Tonda má rozdělanou lekci",
    );
    expect(lessonsOf(0, 1)).toBe("0\u00a0z\u00a01\u00a0lekce");
  });

  it("datum je podle Prahy a rok nese jen mimo letošek", () => {
    expect(overviewDate("2027-02-23T23:30:00Z", NOW)).toBe("24.\u00a0února");
    expect(overviewDate("2026-12-28T12:00:00Z", NOW)).toBe("28.\u00a0prosince\u00a02026");
  });

  it("u rozdělané lekce to řekne", () => {
    expect(lastActivityLine({ lastActivity: started }, NOW)).toBe(
      "Naposledy 8.\u00a0února: Blikání (rozdělaná)",
    );
    expect(lastActivityLine({ lastActivity: null }, NOW)).toBeNull();
  });
});
