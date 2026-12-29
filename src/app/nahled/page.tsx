import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MonoLabel } from "@/components/ui/Surface";
import { COURSES } from "@/features/lessons/content";
import { lessonPreviewAllowed } from "@/features/lessons/preview";

/** Rozcestník náhledů: všechny lekce z kódu, po kurzech. Na produkci 404. */

export const metadata: Metadata = {
  title: "Náhledy lekcí",
  robots: { index: false, follow: false },
};

export default function LessonPreviewIndex() {
  if (!lessonPreviewAllowed()) notFound();

  return (
    <main className="section-container py-8 sm:py-12">
      <h1 className="heading-2 mb-2">Náhledy lekcí</h1>
      <p className="lesson-body mb-8 max-w-prose text-ink-500">
        Lekce přímo z kódu, bez databáze. Nic se tu nezapisuje – slouží ke kontrole obsahu
        před nasazením.
      </p>
      <p className="mb-8">
        <Link
          href="/nahled/ucet"
          className="font-semibold text-primary-600 underline underline-offset-4 hover:text-primary-700"
        >
          Přehled pro rodiče a měsíční e-mail
        </Link>
      </p>

      <div className="space-y-8">
        {Object.entries(COURSES).map(([course, lessons]) => (
          <section key={course}>
            <MonoLabel>Kurz {course}</MonoLabel>
            <ol className="mt-2 space-y-1">
              {lessons.map((lesson) => (
                <li key={lesson.slug}>
                  <Link
                    href={`/nahled/${course}/${lesson.slug}`}
                    className="font-semibold text-primary-600 underline underline-offset-4 hover:text-primary-700"
                  >
                    {lesson.order}. {lesson.title}
                  </Link>
                  <span className="text-ink-500">
                    {" "}
                    · {lesson.minutes}
                    {"\u00a0"}min
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </main>
  );
}
