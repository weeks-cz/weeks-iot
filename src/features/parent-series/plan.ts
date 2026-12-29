import { CAMP_CITIES, campCityForRegion, type CampCity } from "@/lib/camp-offer";
import type { EmailTemplate } from "@/lib/email/templates";
import { openTerms } from "./camps";
import { campPreviewEmail, campTermsEmail, firstLessonEmail } from "./emails";

/**
 * Komu, kdy a co. Čisté funkce bez databáze a bez odesílání.
 *
 * Id kroku jde do `email_log.step`. Unikátní dvojice (parent_id, step)
 * v databázi zaručuje, že nikdo nedostane stejný e-mail dvakrát.
 * Jednou použité id se proto NIKDY nemění.
 */
export type SeriesStepId = "novi-1-lekce" | "novi-2-tabor" | "novi-3-terminy";

export const SERIES_STEPS: ReadonlyArray<{ id: SeriesStepId; afterDays: number }> = [
  { id: "novi-1-lekce", afterDays: 3 },
  { id: "novi-2-tabor", afterDays: 7 },
  { id: "novi-3-terminy", afterDays: 14 },
];

/** O kolik dní smí krok zaváhat. Pozdější se neposílá, nic se nedohání. */
export const SERIES_TOLERANCE_DAYS = 2;

const DAY = 86_400_000;

export interface SeriesParent {
  id: string;
  email: string;
  accountType: string;
  regionCode: string | null;
  completedAt: string;
}

/** Připomenutí staré sekvence. Kdo ho má v logu, zůstává ve staré sekvenci. */
export const LEGACY_NUDGE = "nudge";

/**
 * Patří účet do série? Jen rodič (samostatný účet od 15 let má jiný tón),
 * jen účet dokončený od data zapnutí a jen ten, kdo už nejede podle staré
 * sekvence. Poslední podmínka platí i pro datum nastavené zpětně.
 */
export function inSeries(
  p: Pick<SeriesParent, "accountType" | "completedAt">,
  start: Date | null,
  legacyNudgeLogged: boolean,
): boolean {
  if (!start || legacyNudgeLogged || p.accountType !== "guardian") return false;
  return new Date(p.completedAt).getTime() >= start.getTime();
}

/** Město, kam se rodič zve. Null = mimo spád, nebo se tam nepřihlašuje. */
function invitedCity(regionCode: string | null, catchment: ReadonlySet<string>): CampCity | null {
  if (!regionCode || !catchment.has(regionCode)) return null;
  const city = campCityForRegion(regionCode);
  return city && CAMP_CITIES[city].prihlasky ? city : null;
}

/**
 * Kroky staré sekvence, které série nahrazuje, aby rodič nedostal totéž
 * dvakrát. Mimo spád zůstává starý `camp` (čekačka měst). S vypnutou sérií
 * je množina prázdná a stará sekvence běží beze změny.
 */
export function replacedLegacySteps(
  p: Pick<SeriesParent, "accountType" | "completedAt">,
  inCatchment: boolean,
  start: Date | null,
  legacyNudgeLogged: boolean,
): ReadonlySet<"nudge" | "camp"> {
  if (!inSeries(p, start, legacyNudgeLogged)) return new Set();
  return new Set(inCatchment ? (["nudge", "camp"] as const) : (["nudge"] as const));
}

/** Krok, který je pro rodiče dnes na řadě. Okna se nepřekrývají, je nejvýš jeden. */
export function dueStep(completedAt: string, now: Date): SeriesStepId | null {
  const age = (now.getTime() - new Date(completedAt).getTime()) / DAY;
  const step = SERIES_STEPS.find(
    (s) => age >= s.afterDays && age <= s.afterDays + SERIES_TOLERANCE_DAYS,
  );
  return step?.id ?? null;
}

/** E-mail pro krok, nebo null, když ho rodič dostat nemá. */
export function templateFor(
  step: SeriesStepId,
  p: { regionCode: string | null; firstLessonDone: boolean },
  catchment: ReadonlySet<string>,
  now: Date,
): EmailTemplate | null {
  if (step === "novi-1-lekce") return p.firstLessonDone ? null : firstLessonEmail();

  const city = invitedCity(p.regionCode, catchment);
  if (!city) return null;
  const terms = openTerms(city, now);
  if (terms.length === 0) return null;
  return step === "novi-2-tabor" ? campPreviewEmail() : campTermsEmail({ city, terms, now });
}
