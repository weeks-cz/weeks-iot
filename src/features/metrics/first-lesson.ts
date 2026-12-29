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
  const who = (type: string) =>
    new Set(
      events
        .filter(
          (e) =>
            e.type === type &&
            String(e.props?.order) === "1" &&
            (e.props?.course ?? "iot") === "iot",
        )
        .map(actor),
    );
  const completed = who("lesson_complete");
  const engaged = who("lesson_engaged");
  return {
    opened: who("lesson_start"),
    completed,
    engaged,
    engagedCompleted: new Set([...engaged].filter((k) => completed.has(k))),
  };
}
