import { describe, expect, it } from "vitest";
import { CERTIFICATES } from "@/features/certificates/content";
import {
  COURSES,
  COURSE_2_LESSONS,
  COURSE_2_SLUG,
  COURSE_3_SLUG,
} from "@/features/lessons/content";
import { celebrationAfter, lessonsDoneAfter, type DoneAfterInput } from "../course-done";

const SLUGS = ["l1", "l2", "l3", "l4", "l5", "l6", "l7"];

/** Finále, nebo malá oslava — přesně to, co `LessonRunner` skládá. */
function celebration(input: DoneAfterInput): "finale" | "lesson" {
  return celebrationAfter(SLUGS, lessonsDoneAfter(input));
}

describe("lessonsDoneAfter", () => {
  it("dítě s lekcemi jen v prohlížeči dostane malou oslavu", () => {
    // Sourozenec dokončil l1–l6 na stejném notebooku; tohle dítě má na serveru nic.
    const input = {
      completedSlugs: [],
      sessionDoneSlugs: SLUGS.slice(0, 6),
      lessonSlug: "l7",
      profileBacked: true,
    };
    expect(celebration(input)).toBe("lesson");
    expect([...lessonsDoneAfter(input)]).toEqual(["l7"]);
  });

  it("dítě se vším na serveru dostane finále", () => {
    expect(
      celebration({
        completedSlugs: SLUGS.slice(0, 6),
        sessionDoneSlugs: [],
        lessonSlug: "l7",
        profileBacked: true,
      }),
    ).toBe("finale");
  });

  it("anonym se vším v relaci dostane finále", () => {
    expect(
      celebration({
        completedSlugs: [],
        sessionDoneSlugs: SLUGS.slice(0, 6),
        lessonSlug: "l7",
        profileBacked: false,
      }),
    ).toBe("finale");
  });

  it("rodič bez profilu počítá relaci jako dřív", () => {
    expect(
      lessonsDoneAfter({
        completedSlugs: [],
        sessionDoneSlugs: ["l1", "l2"],
        lessonSlug: "l3",
        profileBacked: false,
      }),
    ).toEqual(new Set(["l1", "l2", "l3"]));
  });

  it("poslední lekce, když ostatní chybí, je malá oslava", () => {
    expect(
      celebration({
        completedSlugs: ["l1", "l2"],
        sessionDoneSlugs: ["l3"],
        lessonSlug: "l7",
        profileBacked: false,
      }),
    ).toBe("lesson");
    expect(
      celebration({
        completedSlugs: ["l1", "l2"],
        sessionDoneSlugs: [],
        lessonSlug: "l7",
        profileBacked: true,
      }),
    ).toBe("lesson");
  });
});

describe("kurz bez finále (bez certifikátu)", () => {
  it("ani celý hotový kurz nedostane finále, jen malou oslavu", () => {
    expect(celebrationAfter(["stmivac"], new Set(["stmivac"]), false)).toBe("lesson");
  });

  it("kurz s finále se chová jako dřív", () => {
    expect(celebrationAfter(["stmivac"], new Set(["stmivac"]), true)).toBe("finale");
    expect(celebrationAfter(["stmivac"], new Set(["stmivac"]))).toBe("finale");
  });
});

describe("kurzy z obsahu a certifikáty", () => {
  it("každý hotový kurz má finále, a jeho projekt je lekce toho kurzu", () => {
    for (const [course, lessons] of Object.entries(COURSES)) {
      if (course === COURSE_3_SLUG) continue; // rozestavěný, viz test níž
      const cert = CERTIFICATES[course];
      expect(cert, `kurz ${course} nemá certifikát`).toBeDefined();
      expect(lessons.map((l) => l.slug)).toContain(cert!.projectLessonSlug);
    }
  });

  it("rozestavěný kurz 3 certifikát nemá, takže po jediné lekci neslaví konec kurzu", () => {
    expect(CERTIFICATES[COURSE_3_SLUG]).toBeUndefined();
  });

  it("projektem kurzu 2 je jeho poslední lekce", () => {
    expect(CERTIFICATES[COURSE_2_SLUG]?.projectLessonSlug).toBe(COURSE_2_LESSONS.at(-1)?.slug);
  });
});
