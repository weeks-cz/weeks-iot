import { describe, expect, it } from "vitest";
import { successScroll } from "../success-scroll";

describe("successScroll", () => {
  it("když se vejde všechno, začne náhledem pod hlavičkou", () => {
    expect(
      successScroll({ previewTop: 900, ledTop: 1000, buttonBottom: 1500, viewportHeight: 844 }),
    ).toBe(820);
  });

  it("na nízkém telefonu se posune dál, aby bylo vidět i tlačítko", () => {
    const by = successScroll({ previewTop: 900, ledTop: 1060, buttonBottom: 1530, viewportHeight: 640 });
    expect(1530 - by).toBeLessThanOrEqual(640);
    expect(1060 - by).toBeGreaterThanOrEqual(80);
  });

  it("LED má přednost: pod hlavičku ji neschová, ani když tlačítko chybí", () => {
    const by = successScroll({ previewTop: 900, ledTop: 950, buttonBottom: 1800, viewportHeight: 640 });
    expect(950 - by).toBe(80);
  });

  it("bez LED (theremin) rozhoduje tlačítko", () => {
    const by = successScroll({ previewTop: 900, ledTop: null, buttonBottom: 1800, viewportHeight: 640 });
    expect(1800 - by).toBeLessThanOrEqual(640);
  });
});
