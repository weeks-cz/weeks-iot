import type { Metadata } from "next";
import { Alert } from "@/components/ui/Surface";
import { UnsubscribeButton } from "@/features/device-link/components/UnsubscribeButton";
import { INVALID_LINK_MESSAGE } from "@/features/device-link/messages";
import { requestTokenSecret } from "@/features/device-link/token";
import { unsubscribeAccountAction } from "@/features/email-unsubscribe/actions";
import { verifyAccountUnsubscribe } from "@/features/email-unsubscribe/links";

const NBSP = "\u00a0";

export const metadata: Metadata = {
  title: "Odhlášení z obchodních sdělení",
  robots: { index: false, follow: false },
};

/** Jen podpis, žádný dotaz do databáze: GET nikdy nic nemění ani nečte. */
function isValidToken(token: string | undefined): token is string {
  if (!token) return false;
  try {
    return verifyAccountUnsubscribe(token, requestTokenSecret()) !== null;
  } catch {
    return false;
  }
}

/**
 * Odhlášení z obchodních sdělení účtu z odkazu v e-mailu, bez přihlášení.
 * Poštovní klient odhlašuje jedním kliknutím přes `/api/odhlasit/`;
 * tahle stránka je pro člověka, který klikne na odkaz v patičce.
 */
export default async function AccountUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const raw = (await searchParams).t;
  const token = Array.isArray(raw) ? raw[0] : raw;

  return (
    <main className="section-container py-12 sm:py-16">
      <div className="max-w-xl">
        <h1 className="heading-2 mb-4">Odhlášení z obchodních sdělení</h1>
        {isValidToken(token) ? (
          <>
            <p className="mb-6 text-ink-500">
              Kliknutím na tlačítko přestaneme posílat tipy z{NBSP}učebny, novinky o{NBSP}nových
              lekcích a{NBSP}nabídky táborů Weeks. Účet i{NBSP}postup v{NBSP}učebně zůstávají
              a{NBSP}souhlas můžete kdykoli znovu udělit v{NBSP}sekci Účet → Souhlasy.
            </p>
            <UnsubscribeButton token={token} action={unsubscribeAccountAction} />
          </>
        ) : (
          <Alert tone="danger">{INVALID_LINK_MESSAGE}</Alert>
        )}
      </div>
    </main>
  );
}
