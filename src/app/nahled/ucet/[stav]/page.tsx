import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { voiceFor } from "@/features/account/voice";
import { lessonPreviewAllowed } from "@/features/lessons/preview";
import { AccountOverview } from "@/features/parent-overview/components/AccountOverview";
import { PREVIEW_NOW, previewAccount, previewState } from "@/features/parent-overview/preview";

/**
 * Náhled `/ucet` s vymyšlenými daty. Kreslí tutéž komponentu jako účet,
 * jen s `preview`: prvky, které by zapisovaly, nejdou stisknout.
 * Na produkci 404 – viz `lessonPreviewAllowed`.
 */

export const metadata: Metadata = {
  title: "Náhled účtu",
  robots: { index: false, follow: false },
};

export default async function AccountPreviewPage({
  params,
}: {
  params: Promise<{ stav: string }>;
}) {
  if (!lessonPreviewAllowed()) notFound();

  const state = previewState((await params).stav);
  if (!state) notFound();

  return (
    <div className="min-h-dvh bg-paper">
      <p className="border-b border-ink/15 bg-cta-50 px-4 py-2 text-sm text-ink-700">
        <Link href="/nahled/ucet" className="font-semibold underline underline-offset-4">
          Náhled
        </Link>
        , vymyšlená data: {state.label}. Tlačítka nic nedělají.
      </p>
      <main className="section-container flex flex-col gap-8 py-6 sm:py-8">
        <AccountOverview
          voice={voiceFor(state.accountType)}
          {...previewAccount(state)}
          now={PREVIEW_NOW}
          preview
        />
      </main>
    </div>
  );
}
