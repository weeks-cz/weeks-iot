import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Surface";
import type { CourseOutline } from "../queries";

/**
 * Jeden kurz na úvodní stránce: vlevo název a popis, vpravo lekce.
 *
 * Odkaz na stránku kurzu mají jen navazující kurzy. U prvního vede hlavní
 * cesta rovnou do lekce a druhé tlačítko by ji jen ředilo.
 */
export function HomeCourse({
  outline,
  position,
  total,
  startLessonId,
}: {
  outline: CourseOutline;
  /** Pořadí mezi zveřejněnými kurzy, od jedné. */
  position: number;
  total: number;
  /** Lekce se štítkem „Začni tady“. Jen v prvním kurzu. */
  startLessonId?: string;
}) {
  const follows = position > 1;
  return (
    <div
      id={`kurz-${position}`}
      className="grid scroll-mt-20 gap-10 lg:grid-cols-12"
    >
      <div className="lg:col-span-4">
        <div className="lg:sticky lg:top-24">
          <MonoLabel className="mb-3">
            {total > 1 ? `Kurz ${position} ze ${total}` : `Kurz ${position}`}
            {follows && " · navazuje"}
          </MonoLabel>
          <h2 className="heading-2 mb-4 text-balance">{outline.title}</h2>
          {outline.summary && <p className="leading-relaxed text-ink-500">{outline.summary}</p>}
          {follows && (
            <ButtonLink href={`/kurz/${outline.slug}`} variant="outline" className="mt-6">
              Prohlédnout kurz {position} <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          )}
        </div>
      </div>

      {/* Publikovaná lekce je celá odkaz. Řádek s hover efektem, na
          který se nedá kliknout, působí rozbitě. */}
      <ol className="divide-y divide-ink/10 self-start overflow-hidden rounded-md border border-ink bg-white shadow-hard lg:col-span-8">
        {outline.lessons.map((lesson) => {
          const body = (
            <div className="flex items-start gap-5 p-5 sm:p-6">
              <span className="w-10 shrink-0 font-mono text-2xl font-semibold tabular-nums text-ink-300">
                {String(lesson.orderIndex).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="font-display text-lg font-semibold text-ink">{lesson.title}</h3>
                  {lesson.id === startLessonId && (
                    <span className="rounded-sm border border-cta-600 bg-cta-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cta-800">
                      Začni tady · bez účtu
                    </span>
                  )}
                  {!lesson.isPublished && (
                    <span className="font-mono text-xs text-ink-300">připravujeme</span>
                  )}
                </div>
                {lesson.summary && (
                  <p className="leading-relaxed text-ink-500">{lesson.summary}</p>
                )}
              </div>
              {lesson.estimatedMinutes && (
                <span className="hidden shrink-0 whitespace-nowrap font-mono text-xs text-ink-300 sm:block">
                  {lesson.estimatedMinutes}
                  {"\u00a0"}min
                </span>
              )}
            </div>
          );

          return (
            <li key={lesson.id}>
              {lesson.isPublished ? (
                <Link
                  href={`/kurz/${outline.slug}/${lesson.slug}`}
                  className="group block transition-colors hover:bg-accent-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                >
                  {body}
                </Link>
              ) : (
                <div className="opacity-60">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
