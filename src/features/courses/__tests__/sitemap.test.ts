import { beforeEach, describe, expect, it, vi } from "vitest";

const publicCoursePaths = vi.fn<(slug: string) => Promise<string[]>>();
vi.mock("@/features/courses/queries", () => ({
  publicCoursePaths: (slug: string) => publicCoursePaths(slug),
}));

import sitemap from "@/app/sitemap";

const paths = async () => (await sitemap()).map((e) => new URL(e.url).pathname);

describe("sitemap a kurz 2", () => {
  beforeEach(() => publicCoursePaths.mockReset());

  it("nezveřejněný kurz 2 v mapě není", async () => {
    publicCoursePaths.mockResolvedValue([]);
    const list = await paths();
    expect(list).toContain("/kurz/iot/rozsvit-ledku/");
    expect(list.some((p) => p.startsWith("/kurz/iot-2"))).toBe(false);
  });

  it("zveřejněný kurz 2 přidá přehled a první lekci", async () => {
    publicCoursePaths.mockResolvedValue(["/kurz/iot-2/", "/kurz/iot-2/stmivac/"]);
    expect(await paths()).toEqual(expect.arrayContaining(["/kurz/iot-2/", "/kurz/iot-2/stmivac/"]));
    expect(publicCoursePaths).toHaveBeenCalledWith("iot-2");
  });
});
