// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { voiceFor } from "@/features/account/voice";
import { AccountOverview } from "../components/AccountOverview";
import { PREVIEW_NOW, PREVIEW_STATES, previewAccount, previewState } from "../preview";

/* Serverové akce za tlačítky by přitáhly databázi; tady jde jen o vykreslení. */
vi.mock("@/features/children/actions", () => ({ switchChildAction: async () => ({}) }));
vi.mock("@/features/onboarding/actions", () => ({ joinCityWaitlistAction: async () => ({}) }));

function render(slug: string, preview = true): string {
  const state = previewState(slug)!;
  return renderToStaticMarkup(
    <AccountOverview
      voice={voiceFor(state.accountType)}
      {...previewAccount(state)}
      now={PREVIEW_NOW}
      preview={preview}
    />,
  );
}
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("přehled v účtu – všechny stavy", () => {
  it.each(PREVIEW_STATES.map((s) => s.slug))("%s: bez času učení, nápověd, rodu a dlouhé pomlčky", (slug) => {
    /* Karta tábora a certifikát pod ní mají vlastní, starší texty. */
    const t = text(render(slug)).split("Hotové kurzy")[0]!.split("Léto 2027")[0]!;
    expect(t).not.toMatch(/nápověd|hodin|čas učení/i);
    expect(t).not.toMatch(/dokončil|vyrobil|postavil|zvládl/);
    expect(t).not.toMatch(/—/);
  });

  it("jedno dítě: jediné amber tlačítko, oba kurzy, certifikát, tábor v Praze", () => {
    const html = render("jedno-dite");
    expect(text(html)).toMatch(/Tonda má hotovo 9 z 12 lekcí/);
    expect(text(html)).toMatch(/Co dál: Knoflíkový theremin/);
    expect(text(html)).toMatch(/tábor v Praze/);
    expect(html).toContain("/ucet/certifikat/nahled-tonda/iot/");
    expect(html.match(/<(?:button|a)[^>]*bg-cta-500/g)).toHaveLength(1);
    expect(html.indexOf("Tohle všechno naživo")).toBeLessThan(html.indexOf("Hotové kurzy"));
  });

  it("hotový jen kurz 1 ze dvou: 7 z 12, jeden certifikát, další lekce je z kurzu 2", () => {
    const html = render("kurz-1-hotovy");
    const t = text(html);
    expect(t).toMatch(/Tonda má hotovo 7 z 12 lekcí/);
    expect(t).toMatch(/7 z 7/);
    expect(t).toMatch(/0 z 5/);
    expect(t).not.toMatch(/všech(ny)? /);
    expect(t).toMatch(/Co dál: Stmívač/);
    expect(html).toContain("/ucet/certifikat/nahled-tonda/iot/");
    expect(html).not.toContain("/ucet/certifikat/nahled-tonda/iot-2/");
  });

  it("víc dětí: každé má svůj přehled a žádné tlačítko není hlavní", () => {
    const html = render("vic-deti");
    expect(text(html)).toMatch(/Bára má rozdělanou lekci/);
    expect(text(html)).toMatch(/Odemknout profil/);
    expect(text(html)).toMatch(/28\. prosince 2026/);
    expect(html).not.toMatch(/<(?:button|a)[^>]*bg-cta-500/);
  });

  it("bez hotové lekce: žádné prázdné sekce", () => {
    const t = text(render("bez-lekce"));
    expect(t).toMatch(/Eliška ještě nemá hotovou lekci/);
    expect(t).toMatch(/Co dál: Rozsviť LEDku/);
    expect(t).not.toMatch(/Co už umí|Hotové výrobky|Naposledy/);
  });

  it("jen kurz 1: o kurzu 2 ani slovo, vzorové zapojení je označené, místo tábora čekačka", () => {
    const t = text(render("jen-kurz-1"));
    expect(t).not.toMatch(/IoT 2/);
    expect(t).toMatch(/3 z 7/);
    expect(t.match(/vzorové zapojení/g)).toHaveLength(2);
    expect(t).toMatch(/Vaše město/);
  });

  it("všechno hotové: neslibuje další lekci", () => {
    const t = text(render("vsechno-hotovo"));
    expect(t).toMatch(/hotové všechny lekce/);
    expect(t).toMatch(/7 z 7/);
    expect(t).toMatch(/5 z 5/);
    const html = render("vsechno-hotovo");
    expect(html).toContain("/ucet/certifikat/nahled-tonda/iot/");
    expect(html).toContain("/ucet/certifikat/nahled-tonda/iot-2/");
    expect(t).not.toMatch(/Co dál/);
  });

  it("15+: tyká a nemluví o dětech", () => {
    const t = text(render("15-plus"));
    expect(t).toMatch(/Máš hotovo 2 z 12 lekcí/);
    expect(t).toMatch(/Co už umíš/);
    expect(t).toMatch(/Rozdělaná lekce: Tlačítko/);
    expect(t).not.toMatch(/dítě|dětí|Spravovat profily/);
  });

  it("výpadek: řekne to a netvrdí nulu", () => {
    const t = text(render("chyba"));
    expect(t).toMatch(/nepodařilo načíst/);
    expect(t).not.toMatch(/nemá hotovou lekci/);
  });

  it("v náhledu je všechno, co zapisuje, v inert; v účtu nic", () => {
    const inertRest = (html: string) => {
      /* Odstraní inert bloky i s vnořenými divy a vrátí zbytek. */
      let out = html;
      for (let start = out.indexOf('<div inert="">'); start >= 0; start = out.indexOf('<div inert="">')) {
        let depth = 0;
        const tags = /<(\/?)div\b[^>]*>/g;
        tags.lastIndex = start;
        let end = out.length;
        for (let m = tags.exec(out); m; m = tags.exec(out)) {
          depth += m[1] ? -1 : 1;
          if (depth === 0) {
            end = tags.lastIndex;
            break;
          }
        }
        out = out.slice(0, start) + out.slice(end);
      }
      return out;
    };
    for (const { slug } of PREVIEW_STATES) {
      expect(inertRest(render(slug))).not.toMatch(/<form|<button|weeks\.cz\/tabory/);
    }
    expect(render("jedno-dite", false)).not.toContain('<div inert="">');
  });
});
