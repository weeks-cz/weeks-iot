/**
 * Vyrobí PDF pro učitele z HTML v téhle složce do `public/materialy/`.
 *
 *   node docs/pro-ucitele/pdf.mjs
 *
 * Nezlomitelné mezery doplní až tady (stejné pravidlo jako
 * `src/features/teachers/typography.ts`), v HTML jsou obyčejné.
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../public/materialy");
const FILES = [
  ["plan-hodiny.html", "weeks-plan-hodiny-lekce-1.pdf"],
  ["pracovni-list.html", "weeks-pracovni-list-lekce-1.pdf"],
  ["pracovni-list.html?reseni=1", "weeks-pracovni-list-lekce-1-reseni.pdf"],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [source, target] of FILES) {
  await page.goto(pathToFileURL(here).href + "/" + source, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest("script,style")) continue;
      node.data = node.data
        .replace(/(\d)–(?=\d)/g, "$1–\u2060")
        .replace(/(pinu?|úkolu?|Úkoly|lekc[ei]) (?=\d)/g, "$1\u00a0")
        .replace(/(\d) (?=\S)/g, "$1\u00a0")
        .replace(/(^|[\s(„])([aikosuvzAIKOSUVZ]) (?=\S)/g, "$1$2\u00a0")
        .replace(/ (→|[+−](?=[\s,)]|$))/g, "\u00a0$1")
        .replace(/→ /g, "→\u00a0");
    }
    await document.fonts.ready;
  });
  const overflow = await page.evaluate(() => {
    const el = document.querySelector(".page");
    return el.scrollHeight - el.clientHeight;
  });
  if (overflow > 0) throw new Error(`${source}: obsah přetéká stránku o ${overflow} px`);
  await page.pdf({ path: path.join(out, target), preferCSSPageSize: true, printBackground: true });
  console.log(target);
}
await browser.close();
