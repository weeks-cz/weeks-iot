import type { ComponentProps, ReactNode } from "react";
import type { AccountVoice } from "@/features/account/voice";
import { ButtonLink } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Surface";
import { CertificateCard } from "@/features/certificates/components/CertificateCard";
import type { EarnedCertificate } from "@/features/certificates/queries";
import { ContinueButton } from "@/features/children/components/ContinueButton";
import { CampCta } from "@/features/onboarding/components/CampCta";
import type { ChildOverview } from "../model";
import { ChildOverviewCard, type OverviewProfile } from "./ChildOverviewCard";

/**
 * Obsah `/ucet`: přehled za každé dítě, certifikáty a karta tábora.
 *
 * Bez databáze, takže tutéž komponentu kreslí i náhled `/nahled/ucet`.
 * Náhled běží nad produkční databází a některé prvky zapisují (přepnutí
 * profilu, měření kliknutí na tábor, čekačka měst). S `preview` jsou proto
 * v `inert` – vypadají stejně, ale nejdou stisknout.
 */
export function AccountOverview({
  voice,
  profiles,
  certificates,
  segment,
  offer,
  now,
  preview = false,
}: {
  voice: AccountVoice;
  profiles: { profile: OverviewProfile; overview: ChildOverview | null }[];
  certificates: { childId: string; cert: EarnedCertificate }[];
  segment: ComponentProps<typeof CampCta>["segment"];
  offer: ComponentProps<typeof CampCta>["offer"];
  now: Date;
  preview?: boolean;
}) {
  const guard = (node: ReactNode) => (preview ? <div inert>{node}</div> : node);

  return (
    <>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="heading-3">{voice.overviewHeading}</h1>
          {guard(
            <ButtonLink href="/ucet/deti" variant="outline" size="sm">
              {voice.canAddProfiles ? "Spravovat profily" : "Upravit profil"}
            </ButtonLink>,
          )}
        </div>

        {profiles.length === 0 ? (
          <Card className="p-6">
            <p className="mb-4 text-ink-500">Zatím tu není žádný profil.</p>
            {guard(
              <ButtonLink href="/ucet/deti">
                {voice.canAddProfiles ? "Přidat dítě" : "Vytvořit profil"}
              </ButtonLink>,
            )}
          </Card>
        ) : (
          <ul className="flex flex-col gap-5">
            {profiles.map(({ profile, overview }) => (
              <li key={profile.id}>
                <ChildOverviewCard
                  profile={profile}
                  overview={overview}
                  formal={voice.formal}
                  now={now}
                  certificateCourses={
                    new Set(
                      certificates
                        .filter((c) => c.childId === profile.id)
                        .map((c) => c.cert.courseSlug),
                    )
                  }
                  action={guard(
                    <ContinueButton
                      childId={profile.id}
                      hasPin={profile.hasPin}
                      isLocked={profile.isLocked}
                      /* Amber smí být na obrazovce jedna. U víc dětí žádné
                         z nich není „to hlavní“, takže mají obrys všechny. */
                      variant={profiles.length > 1 ? "outline" : "primary"}
                    />,
                  )}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {certificates.length > 0 && (
        <section>
          <MonoLabel className="mb-2">Hotové kurzy</MonoLabel>
          <h2 className="heading-3 mb-4">Certifikáty</h2>
          <ul className="flex flex-col gap-4">
            {certificates.map(({ childId, cert }) => (
              <li key={`${childId}:${cert.courseSlug}`}>
                {guard(
                  <CertificateCard
                    childId={childId}
                    courseSlug={cert.courseSlug}
                    data={cert.data}
                    lessons={cert.lessons}
                  />,
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {guard(<CampCta segment={segment} offer={offer} placement="ucet" />)}
    </>
  );
}
