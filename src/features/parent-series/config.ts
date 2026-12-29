/**
 * Vypínač série pro nové rodiče.
 *
 * Série je VYPNUTÁ, dokud obě podmínky neplatí najednou:
 *  1. `VERCEL_ENV` je přesně `production` (náhledy mají ostrou databázi
 *     i ostrý Resend, takže tam se nesmí odeslat nic ani s proměnnou);
 *  2. `NEW_PARENT_EMAILS_FROM` je datum `RRRR-MM-DD`, které existuje a není
 *     starší než `EARLIEST_START`.
 *
 * Hodnotou je datum, ne „zapnuto“, schválně: sérii dostane jen účet
 * dokončený od toho dne. Zapnout ji a zapomenout odříznout stávající rodiče
 * tak nejde. Cokoli jiného (`1`, `true`, překlep, prázdno) znamená vypnuto.
 *
 * Datum se čte regexem, ne `Date.parse`: ten v Node vezme i `"1"` (rok 2001)
 * a série by šla všem.
 */

/** Dřívější datum je překlep (třeba loňský rok) a znamená vypnuto. */
export const EARLIEST_START = "2026-12-30";

export type SeriesEnv = Readonly<Record<string, string | undefined>>;

/** Od kdy dokončené účty sérii dostanou. Null = vypnuto. */
export function parentSeriesStart(env: SeriesEnv = process.env): Date | null {
  if (env.VERCEL_ENV !== "production") return null;

  const raw = env.NEW_PARENT_EMAILS_FROM;
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  if (raw < EARLIEST_START) return null;

  const start = new Date(`${raw}T00:00:00.000Z`);
  /* 2027-02-31 se v Date převalí na březen; převod zpátky to odhalí. */
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== raw) return null;
  return start;
}
