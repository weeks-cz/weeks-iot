import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "@/features/lessons/content";
import { LESSON_NOTES, lessonNote } from "../lesson-notes";

describe("věty pro rodiče", () => {
  it("má je každá lekce všech kurzů a žádná navíc", () => {
    expect(Object.keys(LESSON_NOTES).sort()).toEqual(ALL_LESSONS.map((l) => l.slug).sort());
  });

  it.each(Object.entries(LESSON_NOTES))("%s: krátké, bez dlouhé pomlčky, správně ukončené", (_s, n) => {
    for (const text of [n.skill, n.built, n.ask]) {
      expect(text).not.toMatch(/—/);
      expect(text.length).toBeLessThanOrEqual(80);
    }
    expect(n.skill).toMatch(/^\p{Lu}.*[^.]$/u);
    /* Infinitiv na začátku: sedí za „Co už umí“ i „Co už umíš“, bez rodu. */
    expect(n.skill.split(" ")[0]).toMatch(/([aeiíáě]|ís)t$/);
    expect(n.built).not.toMatch(/[.,]/);
    expect(n.ask).toMatch(/\?$/);
  });

  it("neznámý slug ani jméno z prototypu nic nevrátí", () => {
    expect(lessonNote("neexistuje")).toBeNull();
    expect(lessonNote("constructor")).toBeNull();
  });
});
