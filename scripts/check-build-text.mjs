/**
 * Přežil každý text ze zdroje sestavení?
 *
 *   npm run check:text      # po `next build`, čte src/ a .next/
 *
 * ── Proč ───────────────────────────────────────────────────────────────────
 * Minifikátor SWC v Next.js 16.2.4 zahazuje text, když se přes `+` sčítají
 * dva šablonové řetězce, které mají v `${}` jen konstanty:
 *
 *   `asi 20${NBSP}minut. ` + `Běží v${NBSP}prohlížeči.`
 *   → „asi 20 Běží v prohlížeči.“
 *
 * Testy běží nad zdrojem, takže byly zelené, a rodičům chodily zkomolené
 * e-maily. Tahle kontrola proto čte až výsledek.
 *
 * ── Jak ────────────────────────────────────────────────────────────────────
 * Každý textový výraz (řetězec, šablona, součet, text v JSX) se převede na
 * souvislé kusy: místní konstanty se dosadí, kde je hodnota známá až za
 * běhu, text se rozdělí. Stejně se rozeberou sestavené soubory. Kus ze
 * zdroje, který v sestavení celý není, ale je tam jeho podoba s vypuštěnými
 * znaky, je ztracený text. Když tam není ani ta, kód se do sestavení
 * nedostal (nepoužitá funkce); seznam ukáže `--nepouzite`.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

/** Kratší texty se nehlídají: jejich úryvky se najdou všude. */
const MIN_LENGTH = 8;
/** Podle tolika krajních znaků se hledá zkrácená podoba textu. */
const EDGE = 6;
/** Tolik kusů smí z jednoho textu vypadnout, aby se ještě poznal. */
const MAX_GAPS = 5;
const HOLE = null;

function files(dir, accept) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && accept(e.name))
    .map((e) => join(e.parentPath, e.name));
}

/** Uzly, které zakládají obor platnosti pro `const` a `let`. */
const isScope = (n) =>
  ts.isSourceFile(n) || ts.isBlock(n) || ts.isFunctionLike(n) || ts.isModuleBlock(n);

/** Konstanty podle oboru: jméno → výraz, nebo `HOLE` pro parametr a proměnnou bez jasné hodnoty. */
function collectScopes(root) {
  const scopes = new Map();
  const assigned = new Set();
  const add = (scope, name, value) => {
    if (!scopes.has(scope)) scopes.set(scope, new Map());
    const names = scopes.get(scope);
    names.set(name, names.has(name) ? HOLE : value);
  };
  const bind = (scope, name, value) => {
    if (ts.isIdentifier(name)) add(scope, name.text, value);
    else for (const e of name.elements) if (!ts.isOmittedExpression(e)) bind(scope, e.name, HOLE);
  };
  const visit = (node, scope) => {
    const inner = isScope(node) ? node : scope;
    if (ts.isVariableDeclaration(node)) bind(scope, node.name, node.initializer ?? HOLE);
    else if (ts.isParameter(node)) bind(scope, node.name, HOLE);
    else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
      ts.isIdentifier(node.left)
    )
      assigned.add(node.left.text);
    else if (
      (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
      ts.isIdentifier(node.operand)
    )
      assigned.add(node.operand.text);
    ts.forEachChild(node, (child) => visit(child, inner));
  };
  visit(root, root);
  return { scopes, assigned };
}

/** Výraz jako řada kusů textu a děr; `undefined`, když to text není. */
function pieces(node, env, depth = 0) {
  if (depth > 60) return [HOLE];
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isNumericLiteral(node)) return [String(Number(node.text))];
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  )
    return pieces(node.expression, env, depth + 1);
  if (ts.isTemplateExpression(node)) {
    const out = [node.head.text];
    for (const span of node.templateSpans)
      out.push(...(pieces(span.expression, env, depth + 1) ?? [HOLE]), span.literal.text);
    if (env.cut?.has(node)) out.pop();
    return out;
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    if (!hasText(node)) return undefined;
    const left = pieces(node.left, env, depth + 1);
    const right = pieces(node.right, env, depth + 1);
    if (!left && !right) return undefined;
    return [...(left ?? [HOLE]), ...(right ?? [HOLE])];
  }
  if (ts.isIdentifier(node) && !env.assigned.has(node.text)) {
    for (let scope = node.parent; scope; scope = scope.parent) {
      const names = env.scopes.get(scope);
      if (!names?.has(node.text)) continue;
      const value = names.get(node.text);
      return value ? pieces(value, env, depth + 1) : undefined;
    }
  }
  return undefined;
}

/**
 * Šablony v součtu, kterým minifikátor uřízne konec: všechny kromě poslední.
 * Podle nich se dá říct předem, jak by zkomolený text vypadal, i když z něj
 * zbude jen zlomek.
 */
function cutTemplates(node) {
  const found = [];
  const walk = (n) => {
    if (ts.isParenthesizedExpression(n)) walk(n.expression);
    else if (ts.isBinaryExpression(n)) {
      walk(n.left);
      walk(n.right);
    } else if (ts.isTemplateExpression(n)) found.push(n);
  };
  if (ts.isBinaryExpression(node)) walk(node);
  return new Set(found.slice(0, -1));
}

const join2 = (parts) => {
  const out = [""];
  for (const p of parts) {
    if (p === HOLE) out.push("");
    else out[out.length - 1] += p;
  }
  return out.filter(Boolean);
};

/** Text v JSX tak, jak ho složí překladač: konce řádků s odsazením zmizí. */
function jsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  return lines
    .map((line, i) => {
      let l = line.replace(/\t/g, " ");
      if (i > 0) l = l.replace(/^ +/, "");
      if (i < lines.length - 1) l = l.replace(/ +$/, "");
      return l;
    })
    .filter(Boolean)
    .join(" ");
}
const ENTITIES = {
  nbsp: "\u00a0",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  bdquo: "„",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rarr: "→",
  times: "×",
};
const decode = (s) =>
  s.replace(/&(?:#(\d+)|(\w+));/g, (all, code, name) =>
    code ? String.fromCodePoint(Number(code)) : (ENTITIES[name] ?? all),
  );
/** Odsazení a konce řádků překladač přerovná; nezlomitelná mezera není odsazení a zůstává. */
const squash = (s) => s.replace(/[ \t\r\n]+/g, " ");

/** Je ve výrazu text? `i + 1` je sčítání čísel, ne řetězců. */
function hasText(node) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) return true;
  if (ts.isParenthesizedExpression(node)) return hasText(node.expression);
  return ts.isBinaryExpression(node) && (hasText(node.left) || hasText(node.right));
}

/** Není text pro lidi ani pro stránku: typy, importy, klíče, direktivy. */
function isSyntax(node) {
  const p = node.parent;
  return (
    ts.isTypeNode(p) ||
    ts.isImportDeclaration(p) ||
    ts.isExportDeclaration(p) ||
    ts.isExternalModuleReference(p) ||
    (ts.isExpressionStatement(p) && ts.isStringLiteral(node)) ||
    ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p)) && p.name === node)
  );
}

/** Všechny souvislé kusy textu v jednom souboru. */
export function textSegments(name, code) {
  const kind = /\.tsx$/.test(name)
    ? ts.ScriptKind.TSX
    : /\.ts$/.test(name)
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;
  const root = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, kind);
  const env = collectScopes(root);
  const out = [];
  const visit = (node, inside) => {
    let covered = inside;
    if (ts.isJsxText(node)) out.push({ text: decode(jsxText(node.text)), pos: node.pos });
    else if (
      !inside &&
      (ts.isStringLiteralLike(node) ||
        ts.isTemplateExpression(node) ||
        ts.isBinaryExpression(node)) &&
      !isSyntax(node)
    ) {
      const found = pieces(node, env);
      if (found) {
        const texts = join2(found);
        const cut = cutTemplates(node);
        const broken = cut.size > 0 ? join2(pieces(node, { ...env, cut })) : [];
        texts.forEach((text, i) =>
          out.push({
            text,
            pos: node.getStart(root),
            broken: broken.length === texts.length && broken[i] !== text ? broken[i] : undefined,
          }),
        );
        covered = true;
      }
    }
    /* Uvnitř už započteného výrazu se hledá dál jen v dírách ${…}: podmínka
       v nich mívá vlastní texty. */
    ts.forEachChild(node, (child) =>
      visit(child, covered && !(ts.isCallExpression(node) || ts.isConditionalExpression(node))),
    );
  };
  visit(root, false);
  const line = (pos) => root.getLineAndCharacterOfPosition(pos).line + 1;
  return out.map((s) => ({
    text: squash(s.text),
    line: line(s.pos),
    ...(s.broken === undefined ? {} : { broken: squash(s.broken) }),
  }));
}

/**
 * Vznikl `built` z `text` vypadnutím několika souvislých kusů?
 *
 * Kusů je málo a aspoň třetina textu zbyla – jinak by se za zkomolení
 * brala každá kratší podobná věta nebo seznam tříd vzhledu.
 */
function isShortened(built, text) {
  if (built.length >= text.length || built.length < text.length / 3) return false;
  let at = 0;
  let gaps = 0;
  for (let i = 0; i < built.length;) {
    if (built[i] === text[at]) {
      i += 1;
      at += 1;
      continue;
    }
    at = text.indexOf(built.slice(i, i + EDGE), at + 1);
    gaps += 1;
    if (at < 0 || gaps > MAX_GAPS) return false;
  }
  return true;
}

export function readBuild(dir) {
  const seen = new Set();
  for (const file of files(dir, (n) => n.endsWith(".js")))
    for (const s of textSegments(file, readFileSync(file, "utf8"))) seen.add(s.text);
  return indexBuild(seen);
}

export function indexBuild(texts) {
  /* Zkrácený text má pořád stejný začátek nebo konec, stačí hledat mezi těmi. */
  const byEdge = new Map();
  const put = (key, text) => byEdge.set(key, [...(byEdge.get(key) ?? []), text]);
  for (const text of texts) {
    if (text.length < MIN_LENGTH) continue;
    put(`^${text.slice(0, EDGE)}`, text);
    put(`$${text.slice(-EDGE)}`, text);
  }
  return { all: `\u0000${[...texts].join("\u0000")}\u0000`, byEdge };
}

export function lostTexts(sources, build) {
  const lost = [];
  const absent = [];
  const intact = new Map();
  let checked = 0;
  const parsed = sources.flatMap(({ file, code }) =>
    textSegments(file, code).map((s) => ({ file, ...s })),
  );
  /* Kratší text, který někdo opravdu napsal, není zkomolenina delšího. */
  const written = new Set(parsed.map((s) => s.text));
  for (const { file, line, text, broken } of parsed) {
    if (text.length < MIN_LENGTH || !/\s/.test(text.trim())) continue;
    checked += 1;
    if (build.all.includes(text)) {
      intact.set(file, [...(intact.get(file) ?? []), text]);
      continue;
    }
    if (broken && build.all.includes(`\u0000${broken}\u0000`)) {
      lost.push({ file, line, text, built: broken });
      continue;
    }
    const built = [`^${text.slice(0, EDGE)}`, `$${text.slice(-EDGE)}`]
      .flatMap((key) => build.byEdge.get(key) ?? [])
      .filter((candidate) => !written.has(candidate) && isShortened(candidate, text))
      .sort((x, y) => y.length - x.length)[0];
    if (built === undefined) absent.push({ file, line, text });
    else lost.push({ file, line, text, built });
  }
  return { lost, absent, intact, checked };
}

/**
 * Spojí nálezy ze serveru a z prohlížeče.
 *
 * Soubor, ze kterého na jedné straně není většina textů, tam prostě není
 * (stránka jen pro server) a podobný cizí řetězec se nepočítá. Když je ale
 * text celý jen tady zkomolený a nikde jinde v pořádku, hlásí se vždycky.
 */
export function mergeSides(results) {
  const found = new Map();
  for (const [side, { lost, absent, intact }] of Object.entries(results)) {
    const others = Object.entries(results).filter(([s]) => s !== side);
    for (const l of lost) {
      const fine = intact.get(l.file)?.length ?? 0;
      const missing = [...lost, ...absent].filter((x) => x.file === l.file).length;
      const fineElsewhere = others.some(([, r]) => r.intact.get(l.file)?.includes(l.text));
      if (fineElsewhere && fine < missing) continue;
      const key = `${l.file}:${l.line}:${l.text}`;
      if (found.has(key)) found.get(key).sides.push(side);
      else found.set(key, { ...l, sides: [side] });
    }
  }
  return [...found.values()];
}

function main() {
  const root = process.cwd();
  const sides = { server: join(root, ".next/server"), prohlížeč: join(root, ".next/static") };
  if (!existsSync(sides.server) || !existsSync(sides.prohlížeč)) {
    console.error("Chybí sestavení (.next). Nejdřív spusť `next build`.");
    process.exit(2);
  }
  const sources = files(join(root, "src"), (n) => /\.tsx?$/.test(n) && !/\.(test|d)\.tsx?$/.test(n))
    .filter((f) => !f.includes("__tests__"))
    .map((f) => ({ file: relative(root, f).replaceAll("\\", "/"), code: readFileSync(f, "utf8") }));

  const results = {};
  for (const [side, dir] of Object.entries(sides)) {
    results[side] = lostTexts(sources, readBuild(dir));
    if (process.argv.includes("--nepouzite"))
      for (const a of results[side].absent)
        console.log(`není (${side}) ${a.file}:${a.line} ${a.text}`);
  }
  const found = mergeSides(results);

  if (found.length === 0) {
    console.log(
      `Texty v pořádku: ${results.server.checked} kusů ze zdroje, žádný se v sestavení neztratil.`,
    );
    return;
  }
  console.error(`V sestavení se ztratil text na ${found.length} místech:\n`);
  for (const l of found)
    console.error(
      `${l.file}:${l.line} (${l.sides.join(", ")})\n  zdroj:     ${l.text}\n  sestavení: ${l.built}\n`,
    );
  console.error(
    "Nesčítej přes + dva šablonové řetězce s konstantou v ${}; viz hlavička scripts/check-build-text.mjs.",
  );
  process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
