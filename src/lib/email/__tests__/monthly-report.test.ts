import { describe, expect, it } from "vitest";
import { PREVIEW_STATES, previewReport, previewState } from "@/features/parent-overview/preview";
import { withAccountUnsubscribe } from "@/features/email-unsubscribe/links";
import { renderEmail, renderEmailText } from "../layout";
import { doneLessons, monthlyReportEmail, type MonthlyReportInput } from "../monthly-report";

const base: MonthlyReportInput = {
  month: 2,
  formal: true,
  camp: { kind: "open", city: "praha" },
  children: [
    {
      nick: "Tonda",
      completed: ["nocni-svetlo", "stmivac", "ukazatel-hladiny"],
      next: { title: "Knoflíkový theremin", minutes: 20 },
    },
  ],
};
const textOf = (input: MonthlyReportInput) => {
  const t = monthlyReportEmail(input)!;
  return `${t.subject}\n${t.content.preheader}\n${renderEmailText(t.content)}`;
};

describe("monthlyReportEmail", () => {
  it("jedno dítě: co vzniklo, co je nového, otázka a co dál", () => {
    const t = textOf(base);
    expect(t).toContain("Tonda má za únor 3\u00a0hotové lekce");
    expect(t).toContain("Co vzniklo: Noční světlo, stmívač a ukazatel hladiny ze tří LED.");
    expect(t).toContain("Co nově umí: Rozhodovat v programu");
    expect(t).toContain("Zkuste se zeptat: „Kdy se rozsvítí druhá a kdy třetí LED?“");
    expect(t).toContain("Co dál: Knoflíkový theremin, asi 20\u00a0minut.");
    expect(t).toContain("mesto=praha");
  });

  it("měsíc bez hotové lekce se neposílá", () => {
    expect(monthlyReportEmail({ ...base, children: [{ ...base.children[0]!, completed: [] }] })).toBeNull();
    expect(monthlyReportEmail({ ...base, children: [] })).toBeNull();
  });

  it("víc dětí: jeden e-mail, neaktivní dítě se nejmenuje", () => {
    const t = textOf({
      ...base,
      children: [
        base.children[0]!,
        { nick: "Bára", completed: ["rozsvit-ledku"], next: null },
        { nick: "Matýsek", completed: [], next: null },
      ],
    });
    expect(t).toContain("Za únor máte doma 4\u00a0hotové lekce");
    expect(t).toContain("Bára: první rozsvícená LED.");
    expect(t).not.toContain("Matýsek");
  });

  it("mimo spád o táboru ani slovo", () => {
    expect(textOf({ ...base, camp: null })).not.toMatch(/tábor/i);
  });

  it("účtu 15+ tyká", () => {
    const t = textOf({ ...base, formal: false });
    expect(t).toContain("Máš za únor");
    expect(t).not.toMatch(/Zkuste|Odhlásíte|máte/);
  });

  it("všechny stavy náhledu: bez rodu, dlouhé pomlčky a naměřeného času", () => {
    for (const state of PREVIEW_STATES) {
      const report = monthlyReportEmail(previewReport(state));
      if (!report) continue;
      const own = [report.subject, report.content.heading, JSON.stringify(report.content)].join(" ");
      expect(own).not.toMatch(/dokončil|vyrobil|postavil|zvládl|nápověd|—/);
    }
    expect(monthlyReportEmail(previewReport(previewState("bez-lekce")!))).toBeNull();
    expect(monthlyReportEmail(previewReport(previewState("vic-deti")!))?.content.heading).toMatch(/máte doma/);
  });

  it("tvary čísla", () => {
    expect([1, 2, 4, 5, 12].map(doneLessons)).toEqual([
      "1\u00a0hotovou lekci",
      "2\u00a0hotové lekce",
      "4\u00a0hotové lekce",
      "5\u00a0hotových lekcí",
      "12\u00a0hotových lekcí",
    ]);
  });

  it("HTML escapuje přezdívku a nese odhlášení", () => {
    const t = monthlyReportEmail({ ...base, children: [{ ...base.children[0]!, nick: "<b>X</b>" }] })!;
    const html = renderEmail(withAccountUnsubscribe(t, "token").template.content);
    expect(html).not.toContain("<b>X</b>");
    expect(html).toContain("/odhlasit/ucet/?t=token");
    expect(html).toContain("<strong");
  });
});
