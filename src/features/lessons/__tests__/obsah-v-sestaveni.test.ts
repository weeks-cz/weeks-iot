import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Minifikátor Next.js 16.2.4 při sčítání dvou šablonových řetězců s `${}`
 * zahodí konec prvního. Laser tak v prohlížeči tvrdil „dojede na 200 Mezi
 * kroky“, zatímco testy nad zdrojem byly zelené. Ten zápis proto v obsahu
 * lekcí nesmí být vůbec.
 */
const LOST_TEXT = /`[^`]*\$\{[^`]*`\s*\+\s*`[^`]*\$\{/;

const content = join(process.cwd(), "src/features/lessons/content");
const files = readdirSync(content, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));

describe("text lekce přežije sestavení", () => {
  it("vzor pozná zápis, který se v sestavení rozbil", () => {
    expect("`až 200${NBSP}Hz. ` +\n `Mezi 1${NBSP}ms.`").toMatch(LOST_TEXT);
    expect('`až 200${NBSP}Hz. ` +\n "Mezi kroky."').not.toMatch(LOST_TEXT);
  });

  it.each(files)("%s", (file) => {
    expect(readFileSync(join(content, file), "utf8")).not.toMatch(LOST_TEXT);
  });
});
