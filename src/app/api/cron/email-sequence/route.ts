import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendTemplate } from "@/lib/email/send";
import { campCityForRegion } from "@/lib/camp-offer";
import { maskEmail, safeRunDeviceLinkJobs } from "@/features/device-link/jobs";
import {
  accountUnsubscribeToken,
  withAccountUnsubscribe,
} from "@/features/email-unsubscribe/links";
import { parentSeriesStart } from "@/features/parent-series/config";
import { safeRunParentSeries } from "@/features/parent-series/jobs";
import { replacedLegacySteps } from "@/features/parent-series/plan";
import {
  COURSE_SLUG,
  SEQUENCE,
  buildStep,
  nextUnfinishedLesson,
  planSequence,
  type LessonRef,
  type SequenceContext,
} from "@/lib/email/sequence";

/**
 * Cron sekvence po registraci.
 *
 * Běží jednou denně (viz vercel.json). Projde účty, u kterých je nějaký
 * krok sekvence na řadě, a odešle ho.
 *
 * ── Co brání dvojímu odeslání ──────────────────────────────────────────────
 * Unikátní dvojice (parent_id, step) v `email_log`. Řádek se zapisuje
 * i při neúspěchu — jinak by se odeslání zkoušelo donekonečna a člověk by
 * dostal e-mail pokaždé, když Resend chvíli zlobil.
 *
 * ── Souhlas ────────────────────────────────────────────────────────────────
 * Uvítací e-mail je provozní a chodí vždycky. Připomenutí a pozvánka na
 * tábor jsou obchodní sdělení — souhlas se kontroluje TĚSNĚ PŘED odesláním,
 * ne při registraci. Kdo ho mezitím odvolal, další e-mail nedostane.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/* Sekvence může poslat desítky e-mailů; výchozí limit by ji uťal uprostřed. */
export const maxDuration = 60;

/** Kolik e-mailů nejvýš za jeden běh. Chrání limit Resendu i dobu běhu. */
const BATCH = 100;

export async function GET(request: Request) {
  /* Vercel podepisuje cron požadavky hlavičkou s CRON_SECRET.
     Chybějící tajemství znamená ODMÍTNOUT, ne pustit. Dřív tu bylo
     `if (secret) { ... }`, což je fail-open: v prostředí, kde se proměnná
     zapomene nastavit, byl endpoint otevřený — a rozeslání sekvence
     i výpis adres jsou obojí věci, které nesmí spustit kdokoli. */
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/email-sequence] Chybí CRON_SECRET — požadavek odmítnut");
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  /* ── Nácvik nasucho ──────────────────────────────────────────────────
     `?dryRun=1` projde úplně stejnou logikou, ale nic neodešle a nic
     nezapíše — jen vypíše, co by odešlo komu.

     Existuje to proto, že testování téhle routy proti ostrým datům
     poslalo 29. 8. pět uvítacích e-mailů na skutečné schránky. Cron,
     který se nedá vyzkoušet nanečisto, se bude zkoušet naostro. */
  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";

  /* Odkaz na počítač (připomínka + anonymizace) běží PŘED dotazem na rodiče,
     aby ho nepřeskočil early return, a nesmí shodit sekvenci: chyba se
     zaloguje a jde do odpovědi jako `deviceLink: { error }`. */
  const deviceLink = await safeRunDeviceLinkJobs({ dryRun });

  /* Série pro nové rodiče (`features/parent-series`). Bez data
     v NEW_PARENT_EMAILS_FROM je vypnutá: nic nečte, nezapíše ani neodešle
     a odpověď i sekvence níž jsou stejné jako bez ní. */
  const seriesStart = parentSeriesStart();
  const series = await safeRunParentSeries({ dryRun });
  const jobs = { deviceLink, ...(series ? { parentSeries: series } : {}) };

  const service = createServiceClient();
  const results = { sent: 0, skipped: 0, failed: 0, missed: 0 };
  /* Do výpisu jde maskovaná adresa, ne skutečná. Na kontrolu „komu by to
     šlo" stačí poznat účet; celý seznam e-mailů registrovaných rodičů je
     osobní údaj a nemá důvod opouštět databázi kvůli diagnostice. */
  const plan: Array<{ email: string; step: string }> = [];

  const { data: parents } = await service
    .from("parents")
    .select("id, email, account_type, region_code, onboarding_completed_at")
    .not("onboarding_completed_at", "is", null)
    .is("deletion_requested_at", null)
    .order("onboarding_completed_at", { ascending: false })
    .limit(1000);

  if (!parents?.length) {
    return NextResponse.json({
      ...(dryRun ? { dryRun: true } : {}),
      ...results,
      note: "žádné dokončené účty",
      ...jobs,
    });
  }

  const ids = parents.map((p) => p.id);

  const [
    { data: sentLog },
    { data: children },
    { data: catchmentRegions },
    { data: progress },
    { data: courseLessonRows },
  ] =
    await Promise.all([
      service.from("email_log").select("parent_id, step").in("parent_id", ids),
      service
        .from("children")
        .select("parent_id, nick, id")
        .in("parent_id", ids)
        .is("archived_at", null),
      service.from("regions").select("code").eq("is_camp_catchment", true),
      service.from("progress").select("child_id, lesson_id").eq("status", "completed"),
      service
        .from("lessons")
        .select("id, slug, order_index, courses!inner(slug)")
        .eq("is_published", true)
        .eq("courses.slug", COURSE_SLUG),
    ]);

  const already = new Set((sentLog ?? []).map((r) => `${r.parent_id}:${r.step}`));
  const catchment = new Set((catchmentRegions ?? []).map((r) => r.code));
  const completedChildren = new Set((progress ?? []).map((p) => p.child_id));
  /* Dokončené lekce po dítěti: nudge má vést k první nedokončené. */
  const completedByChild = new Map<string, Set<string>>();
  for (const p of progress ?? []) {
    const set = completedByChild.get(p.child_id) ?? new Set<string>();
    set.add(p.lesson_id);
    completedByChild.set(p.child_id, set);
  }
  const courseLessons: LessonRef[] = (courseLessonRows ?? []).map((l) => ({
    id: l.id,
    slug: l.slug,
    orderIndex: l.order_index,
  }));

  const childByParent = new Map<string, { nick: string; id: string }>();
  for (const c of children ?? []) {
    if (!childByParent.has(c.parent_id)) {
      childByParent.set(c.parent_id, { nick: c.nick, id: c.id });
    }
  }

  const now = Date.now();

  for (const parent of parents) {
    if (results.sent >= BATCH) break;

    const child = childByParent.get(parent.id);
    if (!child || !parent.email) continue;

    const completedAt = new Date(parent.onboarding_completed_at!).getTime();
    const ageDays = (now - completedAt) / 86_400_000;

    const sentSteps = new Set(
      SEQUENCE.map((s) => s.id).filter((id) => already.has(`${parent.id}:${id}`)),
    );
    /* Kroky, které u nového rodiče nahrazuje série, se berou jako vyřízené. */
    for (const id of replacedLegacySteps(
      { accountType: parent.account_type, completedAt: parent.onboarding_completed_at! },
      catchment.has(parent.region_code ?? ""),
      seriesStart,
      sentSteps.has("nudge"),
    )) {
      sentSteps.add(id);
    }
    const { send, missed } = planSequence(ageDays, sentSteps);

    /* Prošvihnuté kroky se zapíšou, aby se o ně cron už nepokoušel,
       a neodešlou se. Viz SEQUENCE_TOLERANCE_DAYS. */
    for (const stepId of missed) {
      results.missed += 1;
      if (dryRun) {
        plan.push({ email: maskEmail(parent.email), step: `${stepId} (prošvihnuto)` });
        continue;
      }
      await service.from("email_log").insert({
        parent_id: parent.id,
        step: stepId,
        ok: false,
        error: "prošvihnuto — cron neběžel včas",
      });
    }

    /* Nejvýš jeden e-mail na účet za běh. */
    for (const step of SEQUENCE.filter((s) => s.id === send)) {
      if (step.requiresMarketingConsent) {
        const { data: consented } = await service.rpc("has_consent", {
          p_parent: parent.id,
          p_kind: "marketing",
        } as never);

        if (!consented) {
          results.skipped += 1;
          if (dryRun) continue;
          /* Zapíše se jako přeskočený, aby se to nezkoušelo každý den znovu. */
          await service.from("email_log").insert({
            parent_id: parent.id,
            step: step.id,
            ok: false,
            error: "bez souhlasu s obchodními sděleními",
          });
          continue;
        }
      }

      /* ── Nárok na krok PŘED odesláním ────────────────────────────────
         Řádek se zapisuje první a teprve pak se posílá e-mail. Unikátní
         dvojice (parent_id, step) tím z insertu dělá atomický nárok:
         když selže, znamená to, že krok už někdo obsloužil, a neposílá se.

         Opačné pořadí — poslat a pak zapsat — je přesně ta chyba, která
         se tu už jednou stala: zápis tiše selhával kvůli chybějícímu
         grantu a cron při každém běhu posílal totéž znovu. Odeslaný
         e-mail se nedá vzít zpět, zápis do logu ano. */
      if (dryRun) {
        plan.push({ email: maskEmail(parent.email), step: step.id });
        results.sent += 1;
        continue;
      }

      const { error: claimError } = await service.from("email_log").insert({
        parent_id: parent.id,
        step: step.id,
        ok: false,
        error: "odesílá se",
      });

      if (claimError) {
        /* Duplicita = krok už běží nebo proběhl. Cokoli jiného je chyba
           databáze a e-mail se neposílá, dokud se nevyřeší. */
        if (claimError.code !== "23505") {
          console.error("[cron/email-sequence] Nárok selhal:", claimError.message);
          results.failed += 1;
        }
        continue;
      }

      const ctx: SequenceContext = {
        nick: child.nick,
        formal: parent.account_type !== "self",
        inCatchment: catchment.has(parent.region_code ?? ""),
        campCity: campCityForRegion(parent.region_code),
        startedLearning: completedChildren.has(child.id),
        nextLessonSlug:
          nextUnfinishedLesson(courseLessons, completedByChild.get(child.id) ?? new Set())?.slug ??
          null,
      };

      /* Obchodní sdělení nese odkaz na odhlášení i hlavičky pro jedno
         kliknutí ve schránce. Bez secretu jde jako dřív (Účet → Souhlasy). */
      let template = buildStep(step.id, ctx);
      let headers: Record<string, string> = {};
      const unsubscribeToken = step.requiresMarketingConsent
        ? accountUnsubscribeToken(parent.id)
        : null;
      if (unsubscribeToken) {
        ({ template, headers } = withAccountUnsubscribe(template, unsubscribeToken));
      }

      const result = await sendTemplate(parent.email, template, [], headers);

      await service
        .from("email_log")
        .update({ ok: result.ok, error: result.error ?? null, sent_at: new Date().toISOString() })
        .eq("parent_id", parent.id)
        .eq("step", step.id);

      if (result.ok) results.sent += 1;
      else results.failed += 1;
    }
  }

  console.info("[cron/email-sequence]", { dryRun, ...results });
  return NextResponse.json(
    dryRun ? { dryRun: true, ...results, plan, ...jobs } : { ...results, ...jobs },
  );
}
