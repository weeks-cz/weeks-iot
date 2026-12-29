import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CourseOutline } from "@/features/courses/queries";

const h = vi.hoisted(() => ({
  outlines: {} as Record<string, unknown>,
  progress: { data: [] as unknown[] | null, error: null as unknown },
  childBuilds: vi.fn(),
  inFilter: vi.fn(),
}));

vi.mock("@/features/courses/queries", () => ({
  getCourseOutline: async (slug: string) => h.outlines[slug] ?? null,
}));
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => {
    throw new Error("servisní klient se tu nemá volat přímo");
  },
  createClient: async () => ({
    from: () => ({
      select: () => ({
        in: async (...args: unknown[]) => {
          h.inFilter(...args);
          return h.progress;
        },
      }),
    }),
  }),
}));
vi.mock("@/features/collection/queries", async (original) => ({
  ...(await original<typeof import("@/features/collection/queries")>()),
  childBuilds: h.childBuilds,
}));

import { loadChildOverviews } from "../queries";

const outline = (slug: string, lessons: [string, boolean][]): CourseOutline => ({
  id: slug,
  slug,
  title: slug,
  summary: null,
  publishedCount: lessons.length,
  lessons: lessons.map(([s, isPublished], i) => ({
    id: `id-${s}`,
    slug: s,
    title: s,
    summary: null,
    orderIndex: i + 1,
    estimatedMinutes: 20,
    isPublished,
  })),
});
const row = (child: string, slug: string) => ({
  child_id: child,
  lesson_id: `id-${slug}`,
  started_at: "2027-02-01T10:00:00Z",
  completed_at: "2027-02-01T11:00:00Z",
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.outlines = { iot: outline("iot", [["rozsvit-ledku", true], ["blikani", true], ["tlacitko", false]]) };
  h.progress = { data: [], error: null };
  h.childBuilds.mockReset().mockResolvedValue(new Map());
  h.inFilter.mockReset();
});

describe("loadChildOverviews", () => {
  it("postup dětí se nemíchá a kurz 2 bez zveřejnění chybí", async () => {
    h.progress.data = [row("a", "rozsvit-ledku"), row("a", "blikani"), row("b", "rozsvit-ledku")];
    const map = await loadChildOverviews(["a", "b", "c"]);
    expect(h.inFilter).toHaveBeenCalledWith("child_id", ["a", "b", "c"]);
    expect([map.get("a")?.done, map.get("b")?.done, map.get("c")?.done]).toEqual([2, 1, 0]);
    expect(map.get("a")).toMatchObject({ total: 2, next: null });
    expect(map.get("a")?.courses).toHaveLength(1);
  });

  it("hotová lekce bez uloženého obvodu je označená jako vzorová", async () => {
    h.progress.data = [row("a", "rozsvit-ledku")];
    expect((await loadChildOverviews(["a"])).get("a")?.builds).toMatchObject([
      { slug: "rozsvit-ledku", reference: true },
    ]);
  });

  it("výpadek výtvorů přehled neshodí", async () => {
    h.progress.data = [row("a", "rozsvit-ledku")];
    h.childBuilds.mockRejectedValue(new Error("x"));
    expect((await loadChildOverviews(["a"])).get("a")).toMatchObject({ done: 1 });
  });

  it("výpadek postupu nebo osnovy je null, ne „nic nemá hotové“", async () => {
    h.progress = { data: null, error: { message: "x" } };
    expect((await loadChildOverviews(["a"])).get("a")).toBeNull();
    h.progress = { data: [], error: null };
    h.outlines = {};
    expect((await loadChildOverviews(["a"])).get("a")).toBeNull();
  });

  it("účet bez dětí se do databáze neptá", async () => {
    expect((await loadChildOverviews([])).size).toBe(0);
    expect(h.inFilter).not.toHaveBeenCalled();
  });
});
