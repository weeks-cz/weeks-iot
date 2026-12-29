import { describe, expect, it } from "vitest";
import { indexBuild, lostTexts, mergeSides, textSegments } from "../../../scripts/check-build-text.mjs";

/* Kontrola ztraceného textu běží po sestavení. Tady se zkouší, že ztrátu
   pozná a že nekřičí na texty, které v sestavení jen nejsou nebo jsou jinak
   zapsané – jinak by zastavila nasazení kvůli ničemu. */

const SOURCE = [
  'const NBSP = "\\u00a0";',
  "export const text = `Asi 20${NBSP}minut času. ` +",
  "  `Běží v${NBSP}prohlížeči.`;",
].join("\n");
const FULL = "Asi 20\u00a0minut času. Běží v\u00a0prohlížeči.";
const LOST = "Asi 20\u00a0Běží v\u00a0prohlížeči.";

const check = (code: string, built: string[], file = "src/a.ts") =>
  lostTexts([{ file, code }], indexBuild(built));
const lost = (code: string, built: string[]) => check(code, built).lost.map((l) => l.built);

describe("rozklad zdroje na texty", () => {
  it("dosadí místní konstanty a sečte šablony", () => {
    expect(textSegments("a.ts", SOURCE).map((s) => s.text)).toContain(FULL);
  });

  it("text s hodnotou až za běhu rozdělí, konstantu z cizího souboru taky", () => {
    const code = 'import { SITE } from "x"; const f = (nick: string) => `Profil ${nick} je na ${SITE.url} hotový`;';
    expect(textSegments("a.ts", code).map((s) => s.text)).toEqual(["Profil ", " je na ", " hotový"]);
  });

  it("proměnnou, která se mění, nedosadí", () => {
    const code = "for (let i = 0; i < 3; i++) out.push(`krok ${i + 1}. ze tří`);";
    expect(textSegments("a.ts", code).map((s) => s.text)).toEqual(["krok ", ". ze tří"]);
  });

  it("JSX: entity a odsazené řádky jako překladač", () => {
    const code = "const a = <p>\n  Souhlas &bdquo;Nechci&ldquo;\n  platí hned\n</p>;";
    expect(textSegments("a.tsx", code).map((s) => s.text)).toContain("Souhlas „Nechci“ platí hned");
  });
});

describe("ztracený text", () => {
  it("najde přesně to, co minifikátor udělal s e-mailem", () => {
    expect(lost(SOURCE, [LOST])).toEqual([LOST]);
  });

  it("celý text projde, i jako součást delšího řetězce", () => {
    expect(lost(SOURCE, [FULL])).toEqual([]);
    expect(lost(SOURCE, [`Dobrý den. ${FULL} Děkujeme.`])).toEqual([]);
  });

  it("ztráta na víc místech jednoho textu", () => {
    const code = 'const N = "\\u00a0"; const t = `jedna${N}dva tři ` + `čtyři${N}pět šest ` + `sedm${N}osm`;';
    expect(lost(code, ["jedna\u00a0čtyři\u00a0sedm\u00a0osm"])).toHaveLength(1);
  });

  it("pozná i text, ze kterého zbyl jen zlomek", () => {
    const code =
      'const N = "\\u00a0"; const t = `Dítě v${N}nich postaví třeba semafor, bzučák na tlačítko ` + ' +
      '`a${N}noční světlo, které se rozsvítí samo, když se setmí. Druhý kurz má pět lekcí ` + ' +
      '`a${N}končí lampičkou.`;';
    const built = "Dítě v\u00a0a\u00a0a\u00a0končí lampičkou.";
    expect(lost(code, [built])).toEqual([built]);
  });

  it("nepoužitý kód není ztráta", () => {
    const result = check(SOURCE, ["úplně jiný text"]);
    expect(result.lost).toEqual([]);
    expect(result.absent).toHaveLength(1);
  });

  it("kratší text, který ve zdroji opravdu je, není zkomolenina delšího", () => {
    const code = 'const a = "flex flex-col gap-2 rounded"; const b = "flex flex-col gap-2";';
    expect(lost(code, ["flex flex-col gap-2"])).toEqual([]);
  });
});

describe("server a prohlížeč dohromady", () => {
  it("zkomolenina jen v prohlížeči se hlásí", () => {
    const found = mergeSides({ server: check(SOURCE, []), prohlížeč: check(SOURCE, [LOST]) });
    expect(found).toMatchObject([{ sides: ["prohlížeč"], built: LOST }]);
  });

  it("stránka jen pro server se v prohlížeči nehledá", () => {
    const code = 'const a = "Neplatný vstup. Zkus to."; const b = "Druhá věta tady."; const c = "Třetí věta tady.";';
    const whole = check(code, ["Neplatný vstup. Zkus to.", "Druhá věta tady.", "Třetí věta tady."]);
    expect(mergeSides({ server: whole, prohlížeč: check(code, ["Neplatný vstup"]) })).toEqual([]);
  });
});
