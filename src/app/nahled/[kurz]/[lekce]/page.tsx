import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, MonoLabel } from "@/components/ui/Surface";
import { LessonPreview } from "@/features/lessons/components/LessonPreview";
import { lessonPreviewAllowed, previewLesson } from "@/features/lessons/preview";

/**
 * Náhled lekce pro kontrolu obsahu před nasazením (preview nasazení, lokál).
 *
 * Leží mimo skupinu `(public)` schválně: její layout zapisuje první návštěvu
 * do měření a náhled nemá na produkční data sahat vůbec. Na produkci vrací
 * 404 – viz `lessonPreviewAllowed`.
 */

interface Params {
  kurz: string;
  lekce: string;
}

export const metadata: Metadata = {
  title: "Náhled lekce",
  robots: { index: false, follow: false },
};

export default async function LessonPreviewPage({ params }: { params: Promise<Params> }) {
  if (!lessonPreviewAllowed()) notFound();

  const { kurz, lekce } = await params;
  const lesson = previewLesson(kurz, lekce);
  if (!lesson) notFound();

  return (
    <main className="section-container py-6 sm:py-8">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Link
          href="/nahled"
          className="rounded-sm font-mono text-xs uppercase tracking-[0.2em] text-ink-500 hover:text-ink"
        >
          ← Náhledy lekcí
        </Link>
        <MonoLabel>
          Kurz {kurz} · lekce {lesson.order} · {lesson.minutes}
          {"\u00a0"}min
        </MonoLabel>
      </div>

      <div className="mb-6 max-w-3xl">
        <Alert tone="warning">
          Náhled pro kontrolu obsahu. Postup, výtvory ani měření se nezapisují a na
          produkci tahle stránka není.
        </Alert>
      </div>

      <header className="mb-6 max-w-3xl">
        <h1 className="heading-2 mb-2">{lesson.title}</h1>
        <p className="lesson-body text-ink-500">{lesson.goal}</p>
      </header>

      <div className="max-w-6xl">
        <LessonPreview lessonSlug={lesson.slug} />
      </div>
    </main>
  );
}
