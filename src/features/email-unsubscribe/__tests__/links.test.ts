import { describe, expect, it } from "vitest";
import { renderEmail, renderEmailText } from "@/lib/email/layout";
import { buildStep, type SequenceContext } from "@/lib/email/sequence";
import {
  MARKETING_FOOTNOTE,
  UNSUBSCRIBE_LABEL,
  signAccountUnsubscribe,
  verifyAccountUnsubscribe,
  withAccountUnsubscribe,
} from "../links";

const SECRET = "test-secret-aaaaaaaaaaaaaaaaaaaaaaaa";
const PARENT = "7c1d2e3f-4a5b-4c6d-8e9f-0123456789ab";
const TOKEN = signAccountUnsubscribe(PARENT, SECRET);
const ORIGIN = "https://ucebna.example";

const ctx: SequenceContext = {
  nick: "Bára",
  formal: true,
  inCatchment: true,
  campCity: null,
  startedLearning: true,
  nextLessonSlug: "semafor",
};

describe("odkaz na odhlášení v obchodních sděleních", () => {
  it("token nese id rodiče", () => {
    expect(verifyAccountUnsubscribe(TOKEN, SECRET)).toBe(PARENT);
  });

  it("hlavičky pro jedno kliknutí míří na POST adresu s lomítkem na konci", () => {
    const { headers } = withAccountUnsubscribe(buildStep("nudge", ctx), TOKEN, ORIGIN);
    expect(headers["List-Unsubscribe"]).toBe(
      `<${ORIGIN}/api/odhlasit/?t=${encodeURIComponent(TOKEN)}>`,
    );
    expect(headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("e-mail dostane odkaz na stránku s tlačítkem v HTML i v textu", () => {
    for (const step of ["nudge", "camp"] as const) {
      const original = buildStep(step, ctx);
      const { template } = withAccountUnsubscribe(original, TOKEN, ORIGIN);
      const page = `${ORIGIN}/odhlasit/ucet/?t=${encodeURIComponent(TOKEN)}`;

      expect(template.content.secondaryLink).toEqual({ label: UNSUBSCRIBE_LABEL, url: page });
      expect(template.content.footnote).toBe(MARKETING_FOOTNOTE);
      expect(renderEmail(template.content)).toContain(UNSUBSCRIBE_LABEL);
      expect(renderEmailText(template.content)).toContain(page);
      /* Původní šablona zůstane beze změny. */
      expect(original.content.secondaryLink).toBeUndefined();
    }
  });
});
