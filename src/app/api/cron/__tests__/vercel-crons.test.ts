import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../../../next.config";

/**
 * Cron na Vercelu nenásleduje přesměrování. Cesta, která nesedí
 * s `trailingSlash`, vrátí 308 a úloha tiše nikdy neproběhne. Přesně tak
 * od nasazení neběžela sekvence e-mailů (zjištěno 29. 12. 2026).
 */
const root = process.cwd();
const { crons } = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8")) as {
  crons: Array<{ path: string }>;
};

describe("crony ve vercel.json", () => {
  it("nějaký cron je nastavený", () => {
    expect(crons.length).toBeGreaterThan(0);
  });

  it.each(crons.map((c) => c.path))("%s sedí s trailingSlash a má svou routu", (cron) => {
    const { pathname } = new URL(cron, "https://ucebna.example");
    expect(pathname.endsWith("/")).toBe(nextConfig.trailingSlash === true);
    expect(existsSync(path.join(root, "src/app", pathname, "route.ts"))).toBe(true);
  });
});
