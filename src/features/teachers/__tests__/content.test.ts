import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { COURSE_LESSONS } from "@/features/lessons/content";
import sitemap from "@/app/sitemap";
import { FAQ, LESSON_NOTES, LESSON_PLAN, MATERIALS } from "../content";
import { nbsp } from "../typography";

/* Mapa webu se ptá databáze na kurz 2. */
vi.mock("@/features/courses/queries", () => ({ publicCoursePaths: async () => [] }));

describe("stránka pro učitele", () => {
  it("plán hodiny dá dohromady 45 minut", () => {
    expect(LESSON_PLAN.reduce((sum, part) => sum + part.minutes, 0)).toBe(45);
  });

  it("má popis pro každou lekci kurzu a pro žádnou navíc", () => {
    expect(Object.keys(LESSON_NOTES).sort()).toEqual(COURSE_LESSONS.map((l) => l.slug).sort());
  });

  it("všechny podklady ke stažení existují a jsou PDF", () => {
    for (const { href } of MATERIALS) {
      const file = path.join(process.cwd(), "public", href);
      expect(existsSync(file), href).toBe(true);
      expect(readFileSync(file).subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  it("texty nepoužívají dlouhou pomlčku", () => {
    expect(JSON.stringify([FAQ, LESSON_NOTES, LESSON_PLAN, MATERIALS])).not.toContain("—");
  });

  it("je v mapě webu", async () => {
    expect((await sitemap()).some((entry) => entry.url.endsWith("/pro-ucitele/"))).toBe(true);
  });
});

describe("nbsp", () => {
  it("drží číslo s jednotkou a telefon pohromadě", () => {
    expect(nbsp("za 45 minut")).toBe("za 45\u00a0minut");
    expect(nbsp("+420 732 685 688")).toBe("+420\u00a0732\u00a0685\u00a0688");
  });

  it("neodtrhne číslo pinu", () => {
    expect(nbsp("drátek z pinu 8.")).toBe("drátek z\u00a0pinu\u00a08.");
  });

  it("nezlomí rozsah za pomlčkou", () => {
    expect(nbsp("po 20–30 minutách")).toBe("po 20–\u206030\u00a0minutách");
  });

  it("neodtrhne jednopísmennou předložku ani spojku", () => {
    expect(nbsp("LED a rezistor v obvodu")).toBe("LED a\u00a0rezistor v\u00a0obvodu");
  });

  it("nesahá na slova, která na takové písmeno jen končí", () => {
    expect(nbsp("lekce bliká dál")).toBe("lekce bliká dál");
  });
});
