// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { captureAttribution } from "@/features/anon-session/storage";

/* Odkaz z mailu školám. UTM nejdou dál v adrese: zachytí se při příchodu
   a lekce je čte z uložené relace. */
const MAIL =
  "https://ucebna.weeks.cz/pro-ucitele/?utm_source=skola&utm_medium=email&utm_campaign=vlna2-2027-01&utm_content=zs-test";

describe("zdroj návštěvy z mailu školám", () => {
  beforeEach(() => window.localStorage.clear());

  it("přežije přechod ze stránky pro učitele do lekce", () => {
    captureAttribution(new URL(MAIL), "");
    const inLesson = captureAttribution(
      new URL("https://ucebna.weeks.cz/kurz/iot/rozsvit-ledku/"),
      "https://ucebna.weeks.cz/pro-ucitele/",
    );
    expect(inLesson.attribution).toMatchObject({
      utmSource: "skola",
      utmMedium: "email",
      utmCampaign: "vlna2-2027-01",
      utmContent: "zs-test",
    });
  });
});
