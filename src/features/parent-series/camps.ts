import type { CampCity } from "@/lib/camp-offer";

/**
 * Termíny táborů 2027 pro e-maily.
 *
 * Opsáno z weeks.cz (`/tabory`, `/llms-full.txt`) 29. 12. 2026. Pravda je
 * ve weeks-web `src/lib/turnusy.ts` a NIC tenhle opis nehlídá: když se tam
 * termín zaplní, zruší nebo změní cenu, musí se ve stejné chvíli upravit
 * i tady. Proběhlé termíny z e-mailu zmizí samy (`openTerms`).
 */

export interface CampTerm {
  city: CampCity;
  /** ISO datum prvního dne. */
  start: string;
  /** Jak se termín píše v e-mailu, s nezlomitelnými mezerami. */
  dates: string;
  name: string;
  place: string;
  priceKc: number;
}

const NBSP = "\u00a0";

/** Záloha je u všech termínů stejná a po dni doplatku už zaplatit nejde. */
export const DEPOSIT = {
  amountKc: 2000,
  until: "2027-05-31",
  untilText: `31.${NBSP}května${NBSP}2027`,
} as const;

/** Kolik dní před začátkem se na termín přestane zvát. */
export const INVITE_LEAD_DAYS = 14;

const PRINT = `Tábor 3D tisku a${NBSP}elektroniky`;
const FABLAB = "FabLab VARY&TE, Stará Role";
const BRECTANOVA = `ZŠ Břečťanová, Praha${NBSP}10`;

export const CAMP_TERMS: readonly CampTerm[] = [
  {
    city: "praha",
    start: "2027-07-12",
    dates: `12.–16.${NBSP}července`,
    name: "Tábor herního vývoje",
    place: BRECTANOVA,
    priceKc: 5990,
  },
  {
    city: "praha",
    start: "2027-07-19",
    dates: `19.–23.${NBSP}července`,
    name: PRINT,
    place: `ZŠ Chvaletická, Praha${NBSP}9`,
    priceKc: 5990,
  },
  {
    city: "praha",
    start: "2027-07-26",
    dates: `26.–30.${NBSP}července`,
    name: `Tábor AI a${NBSP}chytré elektroniky`,
    place: BRECTANOVA,
    priceKc: 5990,
  },
  {
    city: "praha",
    start: "2027-07-26",
    dates: `26.–30.${NBSP}července`,
    name: "Tábor webových technologií",
    place: BRECTANOVA,
    priceKc: 5990,
  },
  {
    city: "karlovy-vary",
    start: "2027-07-26",
    dates: `26.–30.${NBSP}července`,
    name: PRINT,
    place: FABLAB,
    priceKc: 5990,
  },
  {
    city: "karlovy-vary",
    start: "2027-08-02",
    dates: `2.–6.${NBSP}srpna`,
    name: PRINT,
    place: FABLAB,
    priceKc: 5990,
  },
];

/** Termíny ve městě, na které má v den `now` ještě smysl zvát. */
export function openTerms(
  city: CampCity,
  now: Date,
  terms: readonly CampTerm[] = CAMP_TERMS,
): CampTerm[] {
  const limit = new Date(now.getTime() + INVITE_LEAD_DAYS * 86_400_000).toISOString().slice(0, 10);
  return terms.filter((t) => t.city === city && t.start >= limit);
}

export function depositAvailable(now: Date): boolean {
  return now.toISOString().slice(0, 10) < DEPOSIT.until;
}

/** `5990` → `5 990 Kč` s nezlomitelnými mezerami. */
export function formatKc(amount: number): string {
  return `${String(amount).replace(/\B(?=(\d{3})+$)/g, NBSP)}${NBSP}Kč`;
}
