import type { Circuit } from "@/features/circuit/types";
import { campOfferFor } from "@/features/camp/offer";
import { CERTIFICATES } from "@/features/certificates/content";
import { earnedCertificate } from "@/features/certificates/eligibility";
import type { EarnedCertificate } from "@/features/certificates/queries";
import { COURSES, COURSE_2_SLUG } from "@/features/lessons/content";
import { applyStep } from "@/features/lessons/apply-step";
import { referenceCircuit } from "@/features/lessons/reference-circuit";
import { lessonSeedCircuit } from "@/features/lessons/seed-circuit";
import type { Lesson } from "@/features/lessons/types";
import { wiringSteps } from "@/features/lessons/wiring-steps";
import type { AccountType } from "@/lib/supabase/types";
import { DEFAULT_CAMP_CATCHMENT, segmentForRegion, type RegionCode } from "@/lib/regions";
import type { MonthlyReportInput } from "@/lib/email/monthly-report";
import type { OverviewProfile } from "./components/ChildOverviewCard";
import { childOverview, type BuildInput, type OverviewCourseInput } from "./model";

/**
 * Vymyšlené účty pro náhled `/nahled/ucet`. Žádná databáze.
 *
 * Lekce, jejich názvy a délky jsou z kódu; vymyšlené jsou jen děti a data
 * dokončení. Přehled z nich počítá tentýž `childOverview` jako v účtu.
 */

/** Dnešek náhledu – pevný, ať se snímky mezi sebou dají porovnat. */
export const PREVIEW_NOW = new Date("2027-03-01T09:00:00Z");

const COURSE_TITLES: Record<string, string> = {
  iot: "Elektronika a IoT",
  "iot-2": "Elektronika a IoT 2",
};

interface PreviewChild {
  profile: OverviewProfile;
  /** Slug lekce → den dokončení. */
  done: Record<string, string>;
  /** Slug rozdělané lekce → den otevření. */
  started?: Record<string, string>;
  /** Hotové lekce bez uloženého obvodu. */
  withoutBuild?: string[];
  /** Postup se nenačetl. */
  failed?: boolean;
}

export interface PreviewState {
  slug: string;
  label: string;
  what: string;
  accountType: AccountType;
  region: RegionCode;
  course2: boolean;
  children: PreviewChild[];
}

const COURSE_1 = {
  "rozsvit-ledku": "2027-01-09",
  blikani: "2027-01-10",
  tlacitko: "2027-01-16",
  semafor: "2027-01-23",
  "plynuly-jas": "2027-01-24",
  zvuk: "2027-01-30",
  "nocni-svetlo": "2027-02-06",
};

const profile = (nick: string, avatar: string, extra: Partial<OverviewProfile> = {}) => ({
  id: `nahled-${nick.toLowerCase()}`,
  nick,
  avatar,
  hasPin: false,
  isLocked: false,
  ...extra,
});

const TONDA: PreviewChild = {
  profile: profile("Tonda", "robot"),
  done: { ...COURSE_1, stmivac: "2027-02-14", "ukazatel-hladiny": "2027-02-24" },
};

export const PREVIEW_STATES: readonly PreviewState[] = [
  {
    slug: "jedno-dite",
    label: "Jedno dítě, 9 z 12",
    what: "Kurz 1 hotový, kurz 2 rozjetý, Praha.",
    accountType: "guardian",
    region: "CZ-PR",
    course2: true,
    children: [TONDA],
  },
  {
    slug: "kurz-1-hotovy",
    label: "Kurz 1 hotový, kurz 2 čeká",
    what: "Oba kurzy zveřejněné, z druhého zatím nic. Jeden certifikát, 7 z 12. Praha.",
    accountType: "guardian",
    region: "CZ-PR",
    course2: true,
    children: [{ profile: profile("Tonda", "robot"), done: COURSE_1 }],
  },
  {
    slug: "vic-deti",
    label: "Víc dětí",
    what: "Tři profily: rozjetý kurz, jen rozdělaná lekce, zamčený profil. Karlovarsko.",
    accountType: "guardian",
    region: "CZ-KA",
    course2: true,
    children: [
      TONDA,
      {
        profile: profile("Bára", "raketa", { hasPin: true }),
        done: {},
        started: { "rozsvit-ledku": "2027-02-27" },
      },
      {
        profile: profile("Matýsek Raketový Kapitán", "zarovka", { hasPin: true, isLocked: true }),
        done: { "rozsvit-ledku": "2026-12-28", blikani: "2027-02-11" },
      },
    ],
  },
  {
    slug: "bez-lekce",
    label: "Žádná hotová lekce",
    what: "Účet je založený, lekci ještě nikdo neotevřel. Praha.",
    accountType: "guardian",
    region: "CZ-PR",
    course2: true,
    children: [{ profile: profile("Eliška", "blesk"), done: {} }],
  },
  {
    slug: "jen-kurz-1",
    label: "Zveřejněný jen kurz 1",
    what: "Kurz 2 v přehledu vůbec není. Dvě lekce bez uloženého obvodu. Kraj mimo spád.",
    accountType: "guardian",
    region: "CZ-MO",
    course2: false,
    children: [
      {
        profile: profile("Jonáš", "zarovka"),
        done: { "rozsvit-ledku": "2027-02-02", blikani: "2027-02-05", tlacitko: "2027-02-20" },
        withoutBuild: ["rozsvit-ledku", "blikani"],
      },
    ],
  },
  {
    slug: "vsechno-hotovo",
    label: "Všechno hotové",
    what: "Oba kurzy, dva certifikáty, žádná další lekce. Středočeský kraj.",
    accountType: "guardian",
    region: "CZ-ST",
    course2: true,
    children: [
      {
        profile: profile("Tonda", "robot"),
        done: {
          ...TONDA.done,
          theremin: "2027-02-25",
          alarm: "2027-02-26",
          "chytra-lampicka": "2027-02-28",
        },
      },
    ],
  },
  {
    slug: "15-plus",
    label: "15+, účet bez rodiče",
    what: "Účet patří tomu, kdo se učí. Tyká se.",
    accountType: "self",
    region: "CZ-PR",
    course2: true,
    children: [
      {
        profile: profile("Verča", "raketa"),
        done: { "rozsvit-ledku": "2027-02-18", blikani: "2027-02-19" },
        started: { tlacitko: "2027-02-22" },
      },
    ],
  },
  {
    slug: "chyba",
    label: "Postup se nenačetl",
    what: "Výpadek databáze: nesmí tvrdit, že dítě nemá nic hotového.",
    accountType: "guardian",
    region: "CZ-PR",
    course2: true,
    children: [{ ...TONDA, failed: true }],
  },
];

export function previewState(slug: string): PreviewState | null {
  return PREVIEW_STATES.find((s) => s.slug === slug) ?? null;
}

const at = (day: string) => `${day}T16:00:00Z`;

const builtCircuits = new Map<string, Circuit>();

/** Obvod, jaký postaví průvodce „Zapoj tenhle krok za mě“. Stavba trvá, proto se pamatuje. */
function builtCircuit(lesson: Lesson): Circuit {
  const known = builtCircuits.get(lesson.slug);
  if (known) return known;

  let circuit = lessonSeedCircuit(lesson);
  for (let i = 0; i < 80; i++) {
    const step = wiringSteps(circuit, lesson.wiring).find((s) => !s.done);
    if (!step) break;
    const after = applyStep(circuit, step);
    if (after === circuit) break;
    circuit = after;
  }
  builtCircuits.set(lesson.slug, circuit);
  return circuit;
}

export function previewAccount(state: PreviewState) {
  /* Náhled hraje databázi: zveřejněný je kurz 1 a podle stavu kurz 2. Další
     kurzy v kódu (kurz 3) zveřejněné nejsou, v účtu by tedy nebyly. */
  const courseEntries = Object.entries(COURSES).filter(
    ([slug]) => slug === "iot" || (slug === COURSE_2_SLUG && state.course2),
  );
  const courses: OverviewCourseInput[] = courseEntries.map(([slug, lessons]) => ({
    slug,
    title: COURSE_TITLES[slug] ?? slug,
    lessons: lessons.map((l) => ({
      id: l.slug,
      slug: l.slug,
      title: l.title,
      orderIndex: l.order,
      estimatedMinutes: l.minutes,
    })),
  }));
  const lessons = courseEntries.flatMap(([, list]) => list);

  const profiles = state.children.map((child) => {
    const builds: BuildInput[] = lessons
      .filter((l) => child.done[l.slug])
      .map((l) => {
        const reference = child.withoutBuild?.includes(l.slug) ?? false;
        return {
          slug: l.slug,
          title: l.title,
          circuit: reference ? referenceCircuit(l.wiring) : builtCircuit(l),
          reference,
        };
      });
    return {
      profile: child.profile,
      overview: child.failed
        ? null
        : childOverview({
            courses,
            builds,
            progress: [
              ...Object.entries(child.done).map(([lessonId, day]) => ({
                lessonId,
                startedAt: at(day),
                completedAt: at(day),
              })),
              ...Object.entries(child.started ?? {}).map(([lessonId, day]) => ({
                lessonId,
                startedAt: at(day),
                completedAt: null,
              })),
            ],
          }),
    };
  });

  const certificates = state.children.flatMap((child) =>
    child.failed
      ? []
      : courses.flatMap((course): { childId: string; cert: EarnedCertificate }[] => {
          const content = CERTIFICATES[course.slug];
          const earned = earnedCertificate(
            course.lessons,
            Object.entries(child.done).map(([lessonId, day]) => ({ lessonId, completedAt: at(day) })),
          );
          const project = course.lessons.find((l) => l.slug === content?.projectLessonSlug);
          if (!content || !earned || !project) return [];
          return [
            {
              childId: child.profile.id,
              cert: {
                courseSlug: course.slug,
                lessons: course.lessons.length,
                data: {
                  name: child.profile.nick,
                  courseTitle: course.title,
                  projectTitle: project.title,
                  skills: content.skills,
                  completedAt: earned.completedAt,
                },
              },
            },
          ];
        }),
  );

  return {
    profiles,
    certificates,
    segment: segmentForRegion(state.region, DEFAULT_CAMP_CATCHMENT),
    offer: campOfferFor({
      regionCode: state.region,
      catchment: DEFAULT_CAMP_CATCHMENT,
      anonymous: false,
    }),
  };
}

/** Únorový e-mail pro účet z náhledu – z týchž dat jako obrazovka. */
export function previewReport(state: PreviewState): MonthlyReportInput {
  const account = previewAccount(state);
  return {
    month: 2,
    formal: state.accountType !== "self",
    camp: account.offer,
    children: state.children.map((child, i) => ({
      nick: child.profile.nick,
      completed: Object.entries(child.done)
        .filter(([, day]) => day.startsWith("2027-02"))
        .sort(([, a], [, b]) => a.localeCompare(b))
        .map(([slug]) => slug),
      next: account.profiles[i]?.overview?.next ?? null,
    })),
  };
}
