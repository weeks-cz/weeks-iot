import { describe, expect, it } from "vitest";
import { isAutomated } from "../automation";

describe("isAutomated", () => {
  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/130 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0) HeadlessChrome/130.0.0.0 Safari/537.36",
    "facebookexternalhit/1.1",
  ])("pozná robota: %s", (userAgent) => expect(isAutomated({ userAgent })).toBe(true));

  it.each([
    "Mozilla/5.0 (Linux; Android 14; CUBOT NOTE 50) Chrome/130.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) Chrome/130.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.40.107;]",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36",
  ])("člověka nechá: %s", (userAgent) =>
    expect(isAutomated({ userAgent, webdriver: false })).toBe(false));

  it("prohlížeč řízený testem se neměří", () => {
    expect(isAutomated({ userAgent: "Chrome", webdriver: true })).toBe(true);
    expect(isAutomated(undefined)).toBe(false);
  });
});
