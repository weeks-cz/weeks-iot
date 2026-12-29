import type { ChildOverview } from "./model";

/** Texty přehledu. Bez rodu dítěte: profil nese jen přezdívku. */

export const NBSP = "\u00a0";

/** „24. února“, mimo letošek „24. února 2026“. Vždy podle Prahy. */
export function overviewDate(iso: string, now: Date): string {
  const zone = { timeZone: "Europe/Prague" } as const;
  const date = new Date(iso);
  const year = (d: Date) => d.toLocaleDateString("cs-CZ", { ...zone, year: "numeric" });
  return date
    .toLocaleDateString("cs-CZ", {
      ...zone,
      day: "numeric",
      month: "long",
      ...(year(date) === year(now) ? {} : { year: "numeric" }),
    })
    .replace(/\s/g, NBSP);
}

/** „9 z 12 lekcí“ – po „z“ je vždycky druhý pád. */
export function lessonsOf(done: number, total: number): string {
  return [done, "z", total, total === 1 ? "lekce" : "lekcí"].join(NBSP);
}

export function overviewHeadline(
  overview: Pick<ChildOverview, "done" | "total" | "lastActivity">,
  nick: string,
  formal: boolean,
): string {
  const { done, total } = overview;
  if (done === 0) {
    if (overview.lastActivity) return formal ? `${nick} má rozdělanou lekci` : "Máš rozdělanou lekci";
    return formal ? `${nick} ještě nemá hotovou lekci` : "Ještě nemáš hotovou lekci";
  }
  const who = formal ? `${nick} má` : "Máš";
  if (done === total) return `${who} hotové všechny lekce`;
  return `${who} hotovo ${lessonsOf(done, total)}`;
}

export function lastActivityLine(overview: Pick<ChildOverview, "lastActivity">, now: Date): string | null {
  const last = overview.lastActivity;
  if (!last) return null;
  return `Naposledy ${overviewDate(last.at, now)}: ${last.title}${last.completed ? "" : " (rozdělaná)"}`;
}
