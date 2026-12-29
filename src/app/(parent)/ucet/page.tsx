import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Surface";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, getSession } from "@/features/account/session";
import { signUpMethod } from "@/features/auth/method";
import { segmentForRegion } from "@/lib/regions";
import { campOfferFor } from "@/features/camp/offer";
import { getChildren } from "@/features/children/queries";
import { getCampCatchment } from "@/features/onboarding/queries";
import { consentStatuses } from "@/features/consent/logic";
import { voiceFor } from "@/features/account/voice";
import { earnedCertificates } from "@/features/certificates/queries";
import { RegistrationPixel } from "@/features/cookies/RegistrationPixel";
import { ClearAnonSession } from "@/features/anon-session/components/ClearAnonSession";
import { ClearOnboardingDraft } from "@/features/onboarding/components/ClearOnboardingDraft";
import { AdoptProgressPrompt } from "@/features/anon-session/components/AdoptProgressPrompt";
import { ACTIVE_CHILD_COOKIE } from "@/features/children/constants";
import { pickActiveChild } from "@/features/children/active";
import { AccountOverview } from "@/features/parent-overview/components/AccountOverview";
import { loadChildOverviews } from "@/features/parent-overview/queries";
import { cookies } from "next/headers";

export const metadata: Metadata = { title: "Přehled" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ vitejte?: string; heslo?: string; postup?: string }>;
}) {
  const params = await searchParams;

  /* Session už načetl layout — tohle volání je z cache a nestojí nic. */
  const session = await getSession();
  if (!session) redirect("/prihlaseni");

  const parent = session.account;
  const supabase = await createClient();
  /* Pro konverzi `sign_up`. getCurrentUser je z cache požadavku —
     getSession ho už volal, takže to nestojí další dotaz. */
  const method = signUpMethod(await getCurrentUser());

  /* Zbytek paralelně. Sekvenčně by to byly tři round-tripy za sebou,
     což se u databáze v jiném městě sečte. */
  const [children, catchment, { data: consents }] = await Promise.all([
    getChildren(session.userId),
    getCampCatchment(),
    supabase
      .from("consents")
      .select("kind, version, granted, created_at, id")
      .eq("parent_id", session.userId),
  ]);

  const segment = segmentForRegion(
    (parent?.region_code ?? null) as never,
    catchment,
  );
  const voice = voiceFor(parent?.account_type);
  /* Certifikáty se počítají z postupu při každém zobrazení — nic se
     neukládá, takže nemůžou ukázat něco, co dítě neudělalo. */
  const [certificateLists, overviews] = await Promise.all([
    Promise.all(
      children.map(async (child) =>
        (await earnedCertificates(child.id, child.nick)).map((cert) => ({ childId: child.id, cert })),
      ),
    ),
    loadChildOverviews(children.map((c) => c.id)),
  ]);
  const certificates = certificateLists.flat();

  /* Nabídka převzetí se ukáže jen mimo vítání: po onboardingu přenos
     udělal onboarding sám a ClearAnonSession postup smazal. */
  const activeChild = pickActiveChild(
    children,
    (await cookies()).get(ACTIVE_CHILD_COOKIE)?.value,
  );

  const outdated = consentStatuses(
    consents ?? [],
    parent?.account_type !== "self",
  ).filter((s) => s.outdated);

  return (
    <div className="flex flex-col gap-8">
      {params.vitejte === "1" && (
        <RegistrationPixel userId={session.userId} method={method} />
      )}
      {params.vitejte === "1" && params.postup !== "chyba" && <ClearAnonSession />}
      {params.vitejte === "1" && <ClearOnboardingDraft />}
      {params.vitejte && (
        <Alert tone="success" title="Účet je hotový">
          Profil dítěte je připravený. Můžete rovnou začít první lekcí.
        </Alert>
      )}
      {params.heslo === "zmeneno" && <Alert tone="success">Heslo bylo změněno.</Alert>}
      {!params.vitejte && (
        <AdoptProgressPrompt
          profiles={children.map((c) => ({ id: c.id, nick: c.nick, avatar: c.avatar }))}
          activeChildId={activeChild?.id ?? null}
        />
      )}

      {outdated.length > 0 && (
        <Alert tone="warning" title="Aktualizovali jsme znění souhlasů">
          <p>
            Prosím projděte si je a potvrďte.{" "}
            <Link href="/ucet/souhlasy" className="font-semibold underline underline-offset-4">
              Přejít na souhlasy
            </Link>
          </p>
        </Alert>
      )}

      <AccountOverview
        voice={voice}
        profiles={children.map((child) => ({
          profile: child,
          overview: overviews.get(child.id) ?? null,
        }))}
        certificates={certificates}
        segment={segment}
        offer={campOfferFor({
          regionCode: parent?.region_code ?? null,
          catchment,
          anonymous: false,
        })}
        now={new Date()}
      />
    </div>
  );
}
