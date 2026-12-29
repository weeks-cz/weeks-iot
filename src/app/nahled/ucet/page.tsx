import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lessonPreviewAllowed } from "@/features/lessons/preview";
import { PREVIEW_STATES, previewReport } from "@/features/parent-overview/preview";
import { monthlyReportEmail } from "@/lib/email/monthly-report";

/** Rozcestník náhledů přehledu pro rodiče. Na produkci 404. */

export const metadata: Metadata = {
  title: "Náhledy účtu",
  robots: { index: false, follow: false },
};

const LINK = "font-semibold text-primary-600 underline underline-offset-4 hover:text-primary-700";

export default function AccountPreviewIndex() {
  if (!lessonPreviewAllowed()) notFound();

  return (
    <main className="section-container py-8 sm:py-12">
      <h1 className="heading-2 mb-2">Náhledy účtu</h1>
      <p className="mb-8 max-w-prose text-ink-500">
        Přehled pro rodiče s vymyšlenými dětmi, bez databáze. Nic se tu nezapisuje a nic
        neposílá.
      </p>
      <ul className="space-y-4">
        {PREVIEW_STATES.map((state) => (
          <li key={state.slug}>
            <Link href={`/nahled/ucet/${state.slug}`} className={LINK}>
              {state.label}
            </Link>
            <p className="text-sm text-ink-500">{state.what}</p>
            {monthlyReportEmail(previewReport(state)) ? (
              /* Celý dokument z route handleru, ne stránka – next/link by ho neuměl. */
              <a href={`/nahled/ucet/email/${state.slug}/`} className={`${LINK} text-sm`}>
                Měsíční e-mail
              </a>
            ) : (
              <p className="text-sm text-ink-500">Měsíční e-mail by neodešel.</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
