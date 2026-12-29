import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderEmail, renderEmailText } from "@/lib/email/layout";
import type { EmailTemplate } from "@/lib/email/templates";
import { COURSES } from "@/features/lessons/content";
import { signAccountUnsubscribe, withAccountUnsubscribe } from "@/features/email-unsubscribe/links";
import { CAMP_TERMS, depositAvailable, formatKc, openTerms } from "../camps";
import { campPreviewEmail, campTermsEmail, firstLessonEmail } from "../emails";

const NOW = new Date("2027-01-20T09:00:00Z");
const praha = campTermsEmail({ city: "praha", terms: openTerms("praha", NOW), now: NOW });
const vary = campTermsEmail({
  city: "karlovy-vary",
  terms: openTerms("karlovy-vary", NOW),
  now: NOW,
});
const all: Array<[string, EmailTemplate]> = [
  ["1 lekce", firstLessonEmail()],
  ["2 tábor", campPreviewEmail()],
  ["3 Praha", praha],
  ["3 Karlovy Vary", vary],
];

const words = (t: EmailTemplate) =>
  [
    t.subject,
    t.content.preheader,
    t.content.heading,
    ...t.content.paragraphs,
    ...(t.content.rows ?? []).flatMap((r) => [r.label, r.title, r.detail]),
    ...(t.content.closing ?? []),
    t.content.button!.label,
  ].join("\n");

describe.each(all)("e-mail %s", (_name, t) => {
  it("krátká pomlčka, žádné vykřičníky, čísla se nezalomí", () => {
    const text = words(t);
    expect(text).not.toMatch(/—|!/);
    expect(text).not.toMatch(/\d (?:Kč|minut|let|\d{3})/);
    expect(text).not.toMatch(/\d\. (?:července|srpna|května)/);
    /* Jednopísmenné předložky a spojky nezůstanou na konci řádku. */
    expect(text).not.toMatch(/(?:^|[\s(])[kosuvzaiKOSUVZAI] /m);
  });

  it("má jedno tlačítko s měřením a odhlášení v HTML i v textu", () => {
    const token = signAccountUnsubscribe("p1", "tajne");
    const { template, headers } = withAccountUnsubscribe(t, token);
    const html = renderEmail(template.content);
    expect(html.match(/padding:14px 28px/g)).toHaveLength(1);
    expect(t.content.button!.url).toContain("utm_campaign=novi-rodice");
    expect(html).toContain("/odhlasit/ucet/?t=");
    expect(renderEmailText(template.content)).toContain("/odhlasit/ucet/?t=");
    expect(headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });
});

describe("fakta v e-mailech", () => {
  it("první lekce sedí s obsahem lekce", () => {
    const lesson = COURSES.iot!.find((l) => l.slug === "rozsvit-ledku")!;
    expect(words(firstLessonEmail())).toContain(lesson.title);
    expect(words(firstLessonEmail())).toContain(`${lesson.minutes}\u00a0minut`);
  });

  it("druhý e-mail slibuje jen to, co je ve zveřejněných kurzech", () => {
    const text = words(campPreviewEmail());
    expect(COURSES.iot).toHaveLength(7);
    expect(text).toContain("první kurz v\u00a0učebně má sedm lekcí");
    const second = COURSES["iot-2"]!;
    expect(second).toHaveLength(5);
    expect(second.at(-1)!.slug).toBe("chytra-lampicka");
    expect(text).toContain("Druhý kurz má pět lekcí a\u00a0končí chytrou lampičkou");
    const slugs = COURSES.iot!.map((l) => l.slug);
    expect(slugs).toEqual(expect.arrayContaining(["semafor", "zvuk", "nocni-svetlo"]));
  });

  it("obrázek je v public a má popisek", () => {
    const { image } = campPreviewEmail().content;
    const file = new URL(image!.src).pathname;
    expect(file).toMatch(/\.jpg$/);
    expect(existsSync(path.join(process.cwd(), "public", file))).toBe(true);
    expect(image!.alt.length).toBeGreaterThan(10);
  });

  it("termíny: jen vybrané město a cena s nezlomitelnými mezerami", () => {
    expect(praha.content.rows).toHaveLength(4);
    expect(vary.content.rows).toHaveLength(2);
    expect(words(vary)).not.toContain("Praha");
    expect(formatKc(5990)).toBe("5\u00a0990\u00a0Kč");
    expect(words(praha)).toContain("5\u00a0990\u00a0Kč");
    expect(praha.content.button!.url).toContain("mesto=praha");
  });

  it("proběhlé a příliš blízké termíny zmizí, záloha končí dnem doplatku", () => {
    expect(openTerms("praha", new Date("2027-07-01T09:00:00Z")).map((t) => t.start)).toEqual([
      "2027-07-19", "2027-07-26", "2027-07-26",
    ]);
    expect(openTerms("karlovy-vary", new Date("2027-07-25T09:00:00Z"))).toEqual([]);
    expect(depositAvailable(new Date("2027-05-30T09:00:00Z"))).toBe(true);
    expect(depositAvailable(new Date("2027-05-31T09:00:00Z"))).toBe(false);
    const june = new Date("2027-06-10T09:00:00Z");
    expect(
      words(campTermsEmail({ city: "praha", terms: openTerms("praha", june), now: june })),
    ).not.toContain("zálohu");
    expect(CAMP_TERMS).toHaveLength(6);
  });
});
