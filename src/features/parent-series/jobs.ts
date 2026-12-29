import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { sendTemplate, type SendResult } from "@/lib/email/send";
import { COURSE_SLUG } from "@/lib/email/sequence";
import { maskEmail } from "@/features/device-link/jobs";
import { accountUnsubscribeToken, withAccountUnsubscribe } from "@/features/email-unsubscribe/links";
import { parentSeriesStart } from "./config";
import {
  LEGACY_NUDGE,
  SERIES_STEPS,
  SERIES_TOLERANCE_DAYS,
  dueStep,
  inSeries,
  templateFor,
  type SeriesParent,
  type SeriesStepId,
} from "./plan";

/**
 * Denní běh série pro nové rodiče. Volá ho cron `/api/cron/email-sequence`.
 *
 * Vypnutá série (`parentSeriesStart` → null) skončí hned: nečte databázi,
 * nic nezapíše a nic neodešle. Úložiště i odesílání jdou podstrčit, protože
 * lokální i náhledové prostředí míří na ostrou databázi a ostrý Resend.
 */

const DAY = 86_400_000;
const FIRST_LESSON_SLUG = "rozsvit-ledku";
/** Kolik e-mailů nejvýš za běh. Chrání limit Resendu i dobu běhu. */
export const SERIES_BATCH = 100;

export interface SeriesStore {
  /** Účty dokončené v rozmezí, nesmazané, s aktivním profilem dítěte. Chyba se HAZÍ. */
  listParents(from: Date, to: Date): Promise<SeriesParent[]>;
  /** `<parent_id>:<step>` zapsaných kroků série a starého `nudge`. Chyba se HAZÍ. */
  loggedSteps(parentIds: string[]): Promise<Set<string>>;
  /** Rodiče, u kterých aspoň jedno dítě dokončilo první lekci. Chyba se HAZÍ. */
  firstLessonDone(parentIds: string[]): Promise<Set<string>>;
  catchment(): Promise<Set<string>>;
  /** Platí souhlas s novinkami právě teď? Chyba se HAZÍ. */
  hasMarketingConsent(parentId: string): Promise<boolean>;
  /** Zapíše krok do `email_log`. false = už tam je, e-mail se neposílá. Chyba se HAZÍ. */
  claim(parentId: string, step: SeriesStepId): Promise<boolean>;
  finish(parentId: string, step: SeriesStepId, result: SendResult): Promise<void>;
}

export interface SeriesDeps {
  store: SeriesStore;
  send: typeof sendTemplate;
  /** Null = chybí secret. Bez odhlášení se neposílá. */
  token: (parentId: string) => string | null;
  start: Date | null;
}

export type SeriesResult = {
  sent: number;
  failed: number;
  noConsent: number;
  plan: Array<{ email: string; step: SeriesStepId }>;
};

export function supabaseSeriesStore(): SeriesStore {
  const db = createServiceClient();
  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  const childrenOf = async (parentIds: string[]) => {
    const { data, error } = await db
      .from("children")
      .select("id, parent_id")
      .in("parent_id", parentIds)
      .is("archived_at", null);
    fail(error);
    return data ?? [];
  };

  return {
    async listParents(from, to) {
      const { data, error } = await db
        .from("parents")
        .select("id, email, account_type, region_code, onboarding_completed_at")
        .gte("onboarding_completed_at", from.toISOString())
        .lte("onboarding_completed_at", to.toISOString())
        .is("deletion_requested_at", null)
        .order("onboarding_completed_at", { ascending: true })
        .limit(500);
      fail(error);
      const rows = (data ?? []).filter((p) => p.email && p.onboarding_completed_at);
      if (rows.length === 0) return [];
      const withChild = new Set((await childrenOf(rows.map((p) => p.id))).map((c) => c.parent_id));
      return rows
        .filter((p) => withChild.has(p.id))
        .map((p) => ({
          id: p.id,
          email: p.email,
          accountType: p.account_type,
          regionCode: p.region_code,
          completedAt: p.onboarding_completed_at!,
        }));
    },
    async loggedSteps(parentIds) {
      const { data, error } = await db
        .from("email_log")
        .select("parent_id, step")
        .in("parent_id", parentIds)
        .in("step", [...SERIES_STEPS.map((s) => s.id), LEGACY_NUDGE]);
      fail(error);
      return new Set((data ?? []).map((r) => `${r.parent_id}:${r.step}`));
    },
    async firstLessonDone(parentIds) {
      const { data: lesson, error } = await db
        .from("lessons")
        .select("id, courses!inner(slug)")
        .eq("slug", FIRST_LESSON_SLUG)
        .eq("courses.slug", COURSE_SLUG)
        .maybeSingle();
      fail(error);
      if (!lesson) throw new Error("První lekce v databázi není.");

      const children = await childrenOf(parentIds);
      if (children.length === 0) return new Set();
      const { data: done, error: progressError } = await db
        .from("progress")
        .select("child_id")
        .eq("lesson_id", lesson.id)
        .eq("status", "completed")
        .in("child_id", children.map((c) => c.id));
      fail(progressError);
      const doneIds = new Set((done ?? []).map((r) => r.child_id));
      return new Set(children.filter((c) => doneIds.has(c.id)).map((c) => c.parent_id));
    },
    async catchment() {
      const { data, error } = await db.from("regions").select("code").eq("is_camp_catchment", true);
      fail(error);
      return new Set((data ?? []).map((r) => r.code));
    },
    async hasMarketingConsent(parentId) {
      const { data, error } = await db.rpc("has_consent", {
        p_parent: parentId,
        p_kind: "marketing",
      } as never);
      fail(error);
      return (data as unknown) === true;
    },
    async claim(parentId, step) {
      const { error } = await db
        .from("email_log")
        .insert({ parent_id: parentId, step, ok: false, error: "odesílá se" });
      if (error?.code === "23505") return false;
      fail(error);
      return true;
    },
    async finish(parentId, step, result) {
      const { error } = await db
        .from("email_log")
        .update({ ok: result.ok, error: result.error ?? null, sent_at: new Date().toISOString() })
        .eq("parent_id", parentId)
        .eq("step", step);
      if (error) console.error("[novi-rodice] Zápis výsledku selhal:", error.message);
    },
  };
}

/** Null = série je vypnutá a neudělalo se vůbec nic. */
export async function runParentSeries(
  opts: { dryRun: boolean; now?: Date },
  deps: Partial<SeriesDeps> = {},
): Promise<SeriesResult | null> {
  const start = deps.start !== undefined ? deps.start : parentSeriesStart();
  if (!start) return null;

  const store = deps.store ?? supabaseSeriesStore();
  const send = deps.send ?? sendTemplate;
  const token = deps.token ?? accountUnsubscribeToken;
  const now = opts.now ?? new Date();
  const result: SeriesResult = { sent: 0, failed: 0, noConsent: 0, plan: [] };

  const oldest = now.getTime() - (SERIES_STEPS.at(-1)!.afterDays + SERIES_TOLERANCE_DAYS) * DAY;
  const from = new Date(Math.max(start.getTime(), oldest));
  const to = new Date(now.getTime() - SERIES_STEPS[0]!.afterDays * DAY);
  if (from > to) return result;

  const due = (await store.listParents(from, to)).flatMap((parent) => {
    const step = dueStep(parent.completedAt, now);
    return step ? [{ parent, step }] : [];
  });
  if (due.length === 0) return result;

  const ids = due.map((d) => d.parent.id);
  const [logged, lessonDone, catchment] = await Promise.all([
    store.loggedSteps(ids),
    store.firstLessonDone(ids),
    store.catchment(),
  ]);

  let attempts = 0;
  for (const { parent, step } of due) {
    if (attempts >= SERIES_BATCH) break;
    if (!inSeries(parent, start, logged.has(`${parent.id}:${LEGACY_NUDGE}`))) continue;
    if (logged.has(`${parent.id}:${step}`)) continue;

    const template = templateFor(
      step,
      { regionCode: parent.regionCode, firstLessonDone: lessonDone.has(parent.id) },
      catchment,
      now,
    );
    if (!template) continue;

    try {
      /* Souhlas těsně před odesláním: kdo ho mezitím odvolal, nedostane nic. */
      if (!(await store.hasMarketingConsent(parent.id))) {
        result.noConsent += 1;
        continue;
      }

      if (opts.dryRun) {
        result.plan.push({ email: maskEmail(parent.email), step });
        continue;
      }

      const unsubscribe = token(parent.id);
      if (!unsubscribe) {
        result.failed += 1;
        continue;
      }

      /* Nárok PŘED odesláním. Odeslaný e-mail nejde vzít zpět, zápis ano. */
      if (!(await store.claim(parent.id, step))) continue;

      attempts += 1;
      const mail = withAccountUnsubscribe(template, unsubscribe);
      const sent = await send(parent.email, mail.template, [], mail.headers);
      await store.finish(parent.id, step, sent);
      if (sent.ok) result.sent += 1;
      else result.failed += 1;
    } catch (err) {
      /* Chyba u jednoho rodiče nezastaví ostatní. Do logu jen id. */
      result.failed += 1;
      console.error("[novi-rodice]", parent.id, step, err instanceof Error ? err.message : err);
    }
  }

  return result;
}

/** Obal pro cron: chyba série nesmí shodit stávající sekvenci. */
export async function safeRunParentSeries(
  opts: { dryRun: boolean; now?: Date },
  deps: Partial<SeriesDeps> = {},
): Promise<SeriesResult | { error: string } | null> {
  try {
    return await runParentSeries(opts, deps);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[novi-rodice] Běh selhal:", message);
    return { error: message };
  }
}
