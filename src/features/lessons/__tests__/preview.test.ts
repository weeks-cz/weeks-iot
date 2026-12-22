import { describe, expect, it } from "vitest";
import { lessonPreviewAllowed, previewLesson } from "../preview";

describe("náhled lekce bez databáze", () => {
  it("na produkci neexistuje", () => {
    expect(lessonPreviewAllowed({ VERCEL_ENV: "production" })).toBe(false);
  });

  it("v preview nasazení a lokálně běží", () => {
    expect(lessonPreviewAllowed({ VERCEL_ENV: "preview" })).toBe(true);
    expect(lessonPreviewAllowed({})).toBe(true);
  });

  it("najde lekci jen v jejím kurzu", () => {
    expect(previewLesson("iot-2", "stmivac")?.title).toBe("Stmívač");
    expect(previewLesson("iot", "stmivac")).toBeNull();
    expect(previewLesson("iot", "nocni-svetlo")?.order).toBe(7);
  });

  it("neznámý kurz ani vlastnost objektu za kurz nepovažuje", () => {
    expect(previewLesson("neni", "stmivac")).toBeNull();
    expect(previewLesson("constructor", "stmivac")).toBeNull();
    expect(previewLesson("__proto__", "stmivac")).toBeNull();
  });
});
