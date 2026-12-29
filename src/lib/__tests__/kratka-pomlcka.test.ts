import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * V textech pro lidi píšeme krátkou pomlčku (–), ne dlouhou (—).
 *
 * Prochází všechny texty v kódu nové aplikace: řetězce, šablony a text v JSX,
 * tedy i metadata, hlášky, e-maily a certifikát. Komentáře se nepočítají.
 */

const LONG_DASH = "\u2014";
const ROOT = join(process.cwd(), "src");

/* Zamrazený táborový kiosek a testy. Znění souhlasů se nesmí změnit bez nové
   verze (viz AGENTS.md), i kdyby šlo jen o pomlčku. */
const SKIP = [/^legacy\//, /__tests__\//, /^features\/consent\/texts\.ts$/];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Texty s dlouhou pomlčkou v jednom souboru jako „řádek: text“. */
function longDashes(file: string, code: string): string[] {
  if (!code.includes(LONG_DASH) && !/&mdash;|\\u2014/i.test(code)) return [];
  const found: string[] = [];
  const source = ts.createSourceFile(
    file,
    code,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const visit = (node: ts.Node) => {
    const isText =
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node);
    if (isText && (node.text.includes(LONG_DASH) || /&mdash;/i.test(node.getText()))) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${line + 1}: ${node.text.trim().replace(/\s+/g, " ").slice(0, 80)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("dlouhá pomlčka", () => {
  it("není v žádném textu nové aplikace", () => {
    const found = sources(ROOT).flatMap((path) => {
      const name = relative(ROOT, path).split(sep).join("/");
      if (SKIP.some((rule) => rule.test(name))) return [];
      return longDashes(name, readFileSync(path, "utf8")).map((hit) => `${name}:${hit}`);
    });
    expect(found).toEqual([]);
  });

  it("pozná text, šablonu i JSX a komentář nechá být", () => {
    expect(longDashes("a.ts", `const a = "běží ${LONG_DASH} pojď";`)).toHaveLength(1);
    expect(longDashes("a.ts", "const a = `${b} " + LONG_DASH + " ${c}`;")).toHaveLength(1);
    expect(longDashes("a.tsx", `const a = <p>běží ${LONG_DASH} pojď</p>;`)).toHaveLength(1);
    expect(longDashes("a.tsx", "const a = <p>běží &mdash; pojď</p>;")).toHaveLength(1);
    expect(longDashes("a.ts", `// běží ${LONG_DASH} pojď\nconst a = 1;`)).toEqual([]);
  });
});
