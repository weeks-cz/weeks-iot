import { describe, expect, it } from "vitest";
import { isVerticalDrag } from "../flyout-scroll";

describe("isVerticalDrag", () => {
  it("tah dolů i nahoru posouvá nabídku", () => {
    expect(isVerticalDrag(3, 12)).toBe(true);
    expect(isVerticalDrag(-2, -11)).toBe(true);
  });

  it("tah do strany nebo šikmo k programu táhne blok", () => {
    expect(isVerticalDrag(12, 2)).toBe(false);
    expect(isVerticalDrag(7, -10)).toBe(false);
  });
});
