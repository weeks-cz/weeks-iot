import { describe, expect, it } from "vitest";
import { parentSeriesStart } from "../config";

const PROD = { VERCEL_ENV: "production" };

describe("vypínač série pro nové rodiče", () => {
  it("platné datum v produkci zapíná", () => {
    expect(
      parentSeriesStart({ ...PROD, NEW_PARENT_EMAILS_FROM: "2027-01-05" })?.toISOString(),
    ).toBe("2027-01-05T00:00:00.000Z");
  });

  it.each([
    undefined, "", " ", "0", "1", "true", "false", "on", "ano", "null", "undefined",
    "2027", "2027-1-5", "5. 1. 2027", "2027-13-01", "2027-02-31", "2027-01-05T00:00:00Z",
    " 2027-01-05", "2027-01-05\n", "2026-01-05", "2026-12-29", "1970-01-01",
  ])("hodnota %j znamená vypnuto", (value) => {
    expect(parentSeriesStart({ ...PROD, NEW_PARENT_EMAILS_FROM: value })).toBeNull();
  });

  it.each([undefined, "", "preview", "development", "Production"])(
    "prostředí %j je vypnuté i s platným datem",
    (env) => {
      expect(
        parentSeriesStart({ VERCEL_ENV: env, NEW_PARENT_EMAILS_FROM: "2027-01-05" }),
      ).toBeNull();
    },
  );
});
