import type { ReactNode } from "react";
import { Avatar } from "@/features/children/avatars";
import { CircuitThumb } from "@/features/collection/components/CircuitThumb";
import { Alert, Badge, Card } from "@/components/ui/Surface";
import { cn } from "@/lib/cn";
import { lastActivityLine, NBSP, overviewDate, overviewHeadline } from "../copy";
import type { ChildOverview, OverviewBuild, OverviewCourse } from "../model";

/** Kolik položek je vidět hned; zbytek se rozbalí. Přehled se má vejít na jednu obrazovku telefonu. */
const VISIBLE = 3;
const THUMB_HEIGHT = 84;

const SUMMARY =
  "inline-flex min-h-11 cursor-pointer items-center rounded-sm text-sm font-semibold text-primary-700 underline underline-offset-4 hover:text-ink";

export interface OverviewProfile {
  id: string;
  nick: string;
  avatar: string;
  hasPin: boolean;
  isLocked: boolean;
}

/** Jedno dítě: kolik má hotovo, co umí, co vyrobilo a co dál. */
export function ChildOverviewCard({
  profile,
  overview,
  formal,
  now,
  action,
  certificateCourses,
}: {
  profile: OverviewProfile;
  /** null = postup se nenačetl. */
  overview: ChildOverview | null;
  /** Vyká rodiči, jinak tyká tomu, kdo se učí sám. */
  formal: boolean;
  now: Date;
  /** Tlačítko do učebny. Dodává ho volající, náhled ho má mrtvé. */
  action: ReactNode;
  /** Slugy kurzů, na které má profil certifikát. */
  certificateCourses: ReadonlySet<string>;
}) {
  const last = overview ? lastActivityLine(overview, now) : null;

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <Avatar id={profile.avatar} className="block size-12 shrink-0 text-ink" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-ink [overflow-wrap:anywhere]">
            {overview ? overviewHeadline(overview, profile.nick, formal) : profile.nick}
          </h2>
          {last && <p className="mt-1 text-sm text-ink-500">{last}</p>}
        </div>
        {profile.isLocked ? (
          <Badge tone="danger">zamčeno</Badge>
        ) : profile.hasPin ? (
          <Badge>PIN</Badge>
        ) : null}
      </div>

      {overview ? (
        <>
          <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {overview.courses.map((course) => (
              <CourseBar
                key={course.slug}
                course={course}
                certificateHref={
                  certificateCourses.has(course.slug)
                    ? `/ucet/certifikat/${profile.id}/${course.slug}/`
                    : null
                }
              />
            ))}
          </ul>

          {overview.done > 0 && (
            <div className="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-2">
              <Skills skills={overview.skills} formal={formal} />
              <Builds builds={overview.builds} now={now} />
            </div>
          )}

          <NextStep overview={overview} action={action} />
        </>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <Alert tone="warning">
            {formal
              ? "Postup se teď nepodařilo načíst. Nic se neztratilo, zkuste stránku otevřít za chvíli."
              : "Postup se teď nepodařilo načíst. Nic se neztratilo, zkus stránku otevřít za chvíli."}
          </Alert>
          <div className="sm:max-w-60">{action}</div>
        </div>
      )}
    </Card>
  );
}

function CourseBar({
  course,
  certificateHref,
}: {
  course: OverviewCourse;
  certificateHref: string | null;
}) {
  return (
    <li className="min-w-0">
      {/* Proužek je jen obrázek, význam nese text pod ním. */}
      <div aria-hidden="true" className="flex gap-1">
        {Array.from({ length: course.total }, (_, i) => (
          <span
            key={i}
            className={cn("h-2 flex-1 rounded-full", i < course.done ? "bg-trust-500" : "bg-ink/15")}
          />
        ))}
      </div>
      <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-ink-500">
        <span>{course.title}</span>
        <span className="font-mono text-xs">
          {course.done}
          {NBSP}z{NBSP}
          {course.total}
        </span>
      </p>
      {certificateHref && (
        <a
          href={certificateHref}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary-700 underline underline-offset-4 hover:text-ink"
        >
          Certifikát (PDF)
        </a>
      )}
    </li>
  );
}

function SkillList({ skills }: { skills: string[] }) {
  return (
    <ul className="grid gap-1.5">
      {skills.map((skill) => (
        <li key={skill} className="flex gap-2.5 leading-snug">
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-trust-700"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m2.5 8.5 3.5 3.5 7.5-8" />
          </svg>
          <span>{skill}</span>
        </li>
      ))}
    </ul>
  );
}

function Skills({ skills, formal }: { skills: string[]; formal: boolean }) {
  if (skills.length === 0) return null;
  const rest = skills.slice(VISIBLE);
  return (
    <section>
      <h3 className="mb-2 font-display text-lg font-semibold">{formal ? "Co už umí" : "Co už umíš"}</h3>
      <SkillList skills={skills.slice(0, VISIBLE)} />
      {rest.length > 0 && (
        <details>
          <summary className={SUMMARY}>
            A{NBSP}další ({rest.length})
          </summary>
          <SkillList skills={rest} />
        </details>
      )}
    </section>
  );
}

function BuildGrid({ builds, now }: { builds: OverviewBuild[]; now: Date }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:gap-3">
      {builds.map((build) => (
        <li key={build.slug} className="min-w-0">
          <CircuitThumb
            circuit={build.circuit}
            label={`${build.reference ? "Vzorové zapojení" : "Obvod"} z lekce ${build.title}`}
            height={THUMB_HEIGHT}
          />
          <p className="mt-1.5 text-sm font-semibold leading-tight">{build.title}</p>
          <p className="text-xs text-ink-500">
            {build.reference ? "vzorové zapojení" : overviewDate(build.completedAt, now)}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Builds({ builds, now }: { builds: OverviewBuild[]; now: Date }) {
  if (builds.length === 0) return null;
  const rest = builds.slice(VISIBLE);
  return (
    <section>
      <h3 className="mb-2 font-display text-lg font-semibold">Hotové výrobky</h3>
      <BuildGrid builds={builds.slice(0, VISIBLE)} now={now} />
      {builds.some((b) => b.reference) && (
        <p className="mt-2 text-xs text-ink-500">
          Vzorové zapojení ukazujeme tam, kde se vlastní obvod neuložil.
        </p>
      )}
      {rest.length > 0 && (
        <details>
          <summary className={SUMMARY}>
            A{NBSP}další ({rest.length})
          </summary>
          <BuildGrid builds={rest} now={now} />
        </details>
      )}
    </section>
  );
}

function NextStep({ overview, action }: { overview: ChildOverview; action: ReactNode }) {
  const { next } = overview;
  const minutes = next?.minutes ? `Asi ${next.minutes}${NBSP}minut, nejlíp na počítači.` : "Nejlíp na počítači.";

  return (
    <div className="mt-5 flex flex-col gap-3 rounded-md border border-ink/25 bg-paper-soft p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-display text-lg font-semibold leading-tight">
          {next ? `${next.started ? "Rozdělaná lekce" : "Co dál"}: ${next.title}` : "Všechno, co je zveřejněné, je hotové"}
        </h3>
        <p className="mt-1 text-sm text-ink-500">
          {next ? minutes : "Hotové lekce jdou otevřít znovu a zkusit jinak."}
        </p>
      </div>
      <div className="sm:min-w-52">{action}</div>
    </div>
  );
}
