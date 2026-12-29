import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { BuildCard } from "@/features/collection/components/BuildCard";
import { collectionItems } from "@/features/collection/queries";
import { CertificateTile } from "@/features/lobby/components/CertificateTile";
import type { CollectionCourse } from "@/features/lobby/queries";
import { certificateCourse } from "@/features/lobby/components/LobbyHeroView";
import { loadCollection } from "./loader";

export const metadata: Metadata = {
  title: "Sbírka",
  robots: { index: false, follow: false },
};

export default async function CollectionPage() {
  const { child, data } = await loadCollection("/ucim-se/sbirka");
  /* Víc kurzů jen po zveřejnění navazujícího a první hotové lekci v něm
     (`collectionCourses`); do té doby vypadá sbírka jako dřív. */
  const several = data.collection.length > 1;

  return (
    <main className="flex-1 bg-paper">
      <div className="section-container py-8">
        <h1 className="heading-2 mb-6">Tvoje sbírka</h1>
        {data.collection.map((entry) => (
          <CourseCollection
            key={entry.course.slug}
            entry={entry}
            childId={child.id}
            nick={child.nick}
            heading={several ? entry.course.title : null}
          />
        ))}
      </div>
    </main>
  );
}

function CourseCollection({
  entry,
  childId,
  nick,
  heading,
}: {
  entry: CollectionCourse;
  childId: string;
  nick: string;
  heading: string | null;
}) {
  const items = collectionItems(entry.path, entry.builds);
  const remaining = entry.path.filter((l) => !l.done).length;
  const next = entry.path.find((l) => !l.done);

  return (
    <section className="mb-12" aria-label={heading ?? undefined}>
      {heading && <h2 className="heading-3 mb-4">{heading}</h2>}
      <div className="mb-8 max-w-md">
        <CertificateTile
          certificate={entry.certificate}
          pdfHref={`/ucet/certifikat/${childId}/${entry.course.slug}/`}
          nick={nick}
          course={certificateCourse(entry.course, entry.path)}
          lessons={entry.path.length}
          remaining={remaining}
        />
      </div>

      <h3 className="mono-label mb-4">Co jsi postavil</h3>
      {items.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <BuildCard key={item.slug} item={item} />
          ))}
        </ul>
      ) : (
        <div className="card-maker max-w-xl p-6">
          <p className="mb-4 text-ink-500">
            Zatím tu nic není. Dokonči první lekci a tvůj obvod se tu objeví.
          </p>
          {next && (
            <ButtonLink variant="primary" href={`/kurz/${entry.course.slug}/${next.slug}`}>
              Začít lekci {next.title} →
            </ButtonLink>
          )}
        </div>
      )}
    </section>
  );
}
