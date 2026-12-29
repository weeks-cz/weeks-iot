import { describe, expect, it } from "vitest";
import { firstLessonActors } from "../first-lesson";

const e = (type: string, anon_id: string, props: Record<string, unknown> = { order: 1, course: "iot" }) => ({
  type, anon_id, parent_id: null, props,
});

describe("první lekce", () => {
  it("robot, který jen otevřel stránku, není začátek", () => {
    const r = firstLessonActors([
      e("lesson_start", "robot"),
      e("lesson_start", "dite"), e("lesson_engaged", "dite"), e("lesson_complete", "dite"),
      e("lesson_start", "druhe"), e("lesson_engaged", "druhe"),
    ]);
    expect(r.opened.size).toBe(3);
    expect(r.engaged.size).toBe(2);
    expect(r.engagedCompleted.size).toBe(1);
  });

  it("první lekce kurzu 2 se do brány nepočítá", () => {
    const r = firstLessonActors([e("lesson_start", "a", { order: 1, course: "iot-2" })]);
    expect(r.opened.size).toBe(0);
  });

  it("dokončení po přihlášení se do poměru nepřihlášených nepočítá", () => {
    const r = firstLessonActors([
      e("lesson_engaged", "a"),
      { ...e("lesson_complete", "a"), parent_id: "rodic" },
      e("lesson_engaged", "b"), e("lesson_complete", "b"),
    ]);
    expect(r.completed.size).toBe(2);
    expect(r.engaged.size).toBe(2);
    expect(r.engagedCompleted.size).toBe(1);
  });

  it("dokončení z doby před lesson_engaged nezvedne nový poměr", () => {
    const r = firstLessonActors([e("lesson_start", "a"), e("lesson_complete", "a")]);
    expect(r.completed.size).toBe(1);
    expect(r.engagedCompleted.size).toBe(0);
  });
});
