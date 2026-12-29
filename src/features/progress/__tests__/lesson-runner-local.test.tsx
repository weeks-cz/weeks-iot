import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countAnonLessons } from "@/features/anon-session/parse";
import { markLessonCompleted, readAnonSession } from "@/features/anon-session/storage";

/**
 * Co po lekci zůstane v prohlížeči.
 *
 * Z těchhle záznamů skládá `/ucet` nabídku „Na tomhle počítači jsou rozdělané
 * lekce“. Lekce, kterou už má dítě v účtu, v ní být nesmí.
 */

const h = vi.hoisted(() => ({
  save: vi.fn<(record: unknown) => Promise<{ ok: boolean }>>(),
  solve: null as null | (() => void),
}));

vi.mock("@/features/progress/actions", () => ({ saveLessonProgressAction: h.save }));
vi.mock("@/features/collection/actions", () => ({
  saveLessonBuildAction: async () => ({ ok: true }),
}));
vi.mock("@/features/analytics/track", async (original) => ({
  ...(await original<typeof import("@/features/analytics/track")>()),
  track: vi.fn(),
  trackOnce: vi.fn(),
}));
vi.mock("@/features/celebrate/components/CourseFinale", () => ({ CourseFinale: () => null }));
vi.mock("@/features/celebrate/components/LessonDone", () => ({ LessonDone: () => null }));
vi.mock("@/features/lessons/components/LessonWorkbench", () => ({
  LessonWorkbench: ({ onSolved }: { onSolved: (hints: number, build: object) => void }) => {
    h.solve = () => onSolved(0, { circuit: { components: [], wires: [] } });
    return null;
  },
}));

const { LessonRunner } = await import("../components/LessonRunner");

function open(props: { needsChildProfile?: boolean; completedSlugs?: string[]; anon?: boolean } = {}) {
  render(
    <LessonRunner
      courseSlug="iot"
      courseTitle="Elektronika a IoT"
      projectTitle="Noční světlo"
      lessonSlug="blikani"
      lessonOrder={2}
      isAuthenticated={!props.anon}
      needsChildProfile={props.needsChildProfile}
      publishedSlugs={["rozsvit-ledku", "blikani", "tlacitko"]}
      completedSlugs={props.completedSlugs ?? []}
      profileId="dite"
    />,
  );
}
const solve = () => act(async () => h.solve!());
const local = () => readAnonSession()?.lessons.map((l) => l.lessonSlug) ?? [];

beforeEach(() => {
  window.localStorage.clear();
  h.save.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

describe("lekce přihlášeného dítěte v prohlížeči", () => {
  it("po zápisu do účtu v prohlížeči nezůstane, takže ji účet nenabízí", async () => {
    open();
    expect(local()).toEqual(["blikani"]);
    await solve();
    expect(h.save).toHaveBeenCalledWith(
      expect.objectContaining({ lessonSlug: "blikani", completedAt: expect.any(String) }),
    );
    expect(countAnonLessons(readAnonSession()!)).toBe(0);
  });

  it("neúspěšný zápis: lekce v prohlížeči zůstává, ať se neztratí", async () => {
    h.save.mockResolvedValue({ ok: false });
    open();
    await solve();
    expect(local()).toEqual(["blikani"]);
  });

  it("spadlé spojení: lekce zůstává", async () => {
    h.save.mockRejectedValue(new Error("síť"));
    open();
    await solve();
    expect(local()).toEqual(["blikani"]);
  });

  it("cizí lekce z téhož počítače zůstávají, i stejná lekce hotová už před přihlášením", async () => {
    markLessonCompleted("iot", "rozsvit-ledku");
    markLessonCompleted("iot", "blikani");
    open();
    await solve();
    expect(local()).toEqual(["rozsvit-ledku", "blikani"]);
  });

  it("znovu otevřená hotová lekce není rozdělaná", async () => {
    open({ completedSlugs: ["blikani"] });
    expect(local()).toEqual([]);
    await solve();
    expect(local()).toEqual([]);
  });

  it("anonym i rodič bez profilu o záznam nepřijdou", async () => {
    open({ anon: true });
    await solve();
    expect(local()).toEqual(["blikani"]);
    expect(h.save).not.toHaveBeenCalled();
    cleanup();

    window.localStorage.clear();
    h.save.mockResolvedValue({ ok: false });
    open({ needsChildProfile: true });
    await solve();
    expect(local()).toEqual(["blikani"]);
  });
});
