/**
 * Kdo otevřel, začal a dokončil první lekci kurzu 1.
 *
 * Kurz se kontroluje výslovně: `order = 1` má i první lekce kurzu 2, a ta by
 * se bez toho počítala do brány.
 */
export interface MetricEvent {
  type: string;
  props: Record<string, unknown> | null;
  anon_id: string | null;
  parent_id: string | null;
}

export const actor = (e: Pick<MetricEvent, "anon_id" | "parent_id">): string =>
  e.anon_id ?? e.parent_id ?? "";

export function firstLessonActors(events: MetricEvent[]) {
  const who = (type: string, from: MetricEvent[] = events) =>
    new Set(
      from
        .filter(
          (e) =>
            e.type === type &&
            String(e.props?.order) === "1" &&
            (e.props?.course ?? "iot") === "iot",
        )
        .map(actor),
    );
  const completed = who("lesson_complete");
  /* `lesson_engaged` se u přihlášených neposílá, takže i dokončení se k němu
     počítá jen z událostí bez účtu – jinak by zlomek míchal dvě skupiny. */
  const anonymous = events.filter((e) => !e.parent_id);
  const engaged = who("lesson_engaged", anonymous);
  const completedAnonymous = who("lesson_complete", anonymous);
  return {
    opened: who("lesson_start"),
    completed,
    engaged,
    engagedCompleted: new Set([...engaged].filter((k) => completedAnonymous.has(k))),
  };
}
