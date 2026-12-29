import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type FakeDb } from "./fake-db";

/* Celá cron routa nad databází v paměti. Resend je nahrazený, nic neodejde. */
let db: FakeDb;
const send = vi.fn();
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => db.client }));

import { GET } from "@/app/api/cron/email-sequence/route";
import { safeRunParentSeries } from "../jobs";

const DAY = 86_400_000;
const NOW = new Date("2027-01-20T09:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

interface P {
  id: string;
  days: number;
  region?: string;
  type?: string;
  done?: boolean;
  log?: string[];
  consent?: boolean;
}

function setup(parents: P[]) {
  db = fakeDb(
    {
      parents: parents.map((p) => ({
        id: p.id,
        email: `${p.id}@example.com`,
        account_type: p.type ?? "guardian",
        region_code: p.region ?? "CZ-PR",
        onboarding_completed_at: ago(p.days),
        deletion_requested_at: null,
      })),
      children: parents.map((p) => ({ id: `c-${p.id}`, parent_id: p.id, nick: "Robo", archived_at: null })),
      regions: [
        { code: "CZ-PR", is_camp_catchment: true },
        { code: "CZ-KA", is_camp_catchment: true },
        { code: "CZ-JM", is_camp_catchment: false },
      ],
      lessons: [
        { id: "l1", slug: "rozsvit-ledku", order_index: 1, is_published: true, courses: { slug: "iot" } },
      ],
      progress: parents
        .filter((p) => p.done)
        .map((p) => ({ child_id: `c-${p.id}`, lesson_id: "l1", status: "completed" })),
      email_log: parents.flatMap((p) => (p.log ?? []).map((step) => ({ parent_id: p.id, step }))),
      device_link_requests: [],
    },
    parents.filter((p) => p.consent !== false).map((p) => p.id),
  );
}

const run = async (query = "") => {
  const res = await GET(
    new Request(`https://ucebna.example/api/cron/email-sequence/${query}`, {
      headers: { authorization: "Bearer cron" },
    }),
  );
  return res.json();
};
const subjects = () => send.mock.calls.map(([m]) => `${m.to}: ${m.subject.replaceAll("\u00a0", " ")}`);
const enable = (from = "2027-01-01") => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEW_PARENT_EMAILS_FROM", from);
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  send.mockReset().mockResolvedValue({ error: null });
  vi.stubEnv("CRON_SECRET", "cron");
  vi.stubEnv("RESEND_API_KEY", "test");
  vi.stubEnv("DEVICE_LINK_SECRET", "tajne");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEW_PARENT_EMAILS_FROM", undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("vypnutá série", () => {
  it.each([undefined, "", "0", "1", "true", "false", "zapnuto", "2026-01-05"])(
    "s hodnotou %j nečte, nezapíše ani neodešle nic",
    async (value) => {
      vi.stubEnv("NEW_PARENT_EMAILS_FROM", value);
      setup([{ id: "a", days: 3.5 }, { id: "b", days: 7.5 }, { id: "c", days: 14.5 }]);
      expect(await safeRunParentSeries({ dryRun: false })).toBeNull();
      expect(db.reads).toEqual([]);
      expect(db.writes).toEqual([]);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it("v náhledu neodešle nic ani s platným datem", async () => {
    enable();
    vi.stubEnv("VERCEL_ENV", "preview");
    setup([{ id: "a", days: 14.5, log: ["welcome", "nudge", "camp"] }, { id: "b", days: 3.5 }]);
    expect(await safeRunParentSeries({ dryRun: false })).toBeNull();
    expect(db.reads).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("cron běží jako dosud: stará sekvence, žádný nový krok, stejná odpověď", async () => {
    setup([
      { id: "a", days: 0.5 },
      { id: "b", days: 3.5, log: ["welcome"] },
      { id: "c", days: 7.5, log: ["welcome", "nudge"] },
      { id: "d", days: 14.5, log: ["welcome", "nudge", "camp"] },
    ]);
    const body = await run();
    expect(subjects()).toEqual([
      "a@example.com: Účet v učebně je hotový",
      "b@example.com: První lekce pořád čeká",
      "c@example.com: To, co staví v učebně, si u nás postaví naživo",
    ]);
    expect(db.tables.email_log!.some((r) => String(r.step).startsWith("novi-"))).toBe(false);
    expect(body).not.toHaveProperty("parentSeries");
  });
});

describe("zapnutá série", () => {
  it("patnáct stávajících rodičů nedostane ze série nic, ani když jsou v okně kroku", async () => {
    enable("2027-01-20");
    setup(Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, days: 0.5 + i * 1.2 })));
    const result = await safeRunParentSeries({ dryRun: false });
    expect(result).toMatchObject({ sent: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
  });

  it("hranice data: patnáct starších účtů nic, první nový účet jeden e-mail", async () => {
    enable("2027-01-10");
    setup([
      /* 10,45 až 16,05 dne: všichni před 10. 1., část přímo v okně třetího kroku. */
      ...Array.from({ length: 15 }, (_, i) => ({ id: `stary${i}`, days: 10.45 + i * 0.4 })),
      { id: "novy", days: 7.5 },
    ]);
    expect(await safeRunParentSeries({ dryRun: false })).toMatchObject({ sent: 1, failed: 0 });
    expect(subjects()).toEqual(["novy@example.com: Z učebny ke skutečnému Arduinu"]);
    expect(db.tables.email_log!.map((r) => r.parent_id)).toEqual(["novy"]);

    /* Kontrola, že bez hranice by staré účty v okně opravdu byly. */
    send.mockClear();
    enable("2027-01-01");
    expect((await safeRunParentSeries({ dryRun: true }))).toHaveProperty("plan.length", 5);
  });

  it("zpětné datum: kdo má starý nudge v logu, zůstává ve staré sekvenci", async () => {
    enable();
    setup([
      { id: "a", days: 4, log: ["welcome", "nudge"] },
      { id: "b", days: 14.5, log: ["welcome", "nudge", "camp"] },
      { id: "c", days: 7.5, log: ["welcome", "nudge"] },
    ]);
    await run();
    expect(subjects()).toEqual(["c@example.com: To, co staví v učebně, si u nás postaví naživo"]);
  });

  it("noví rodiče dostanou krok podle stáří účtu a starý protějšek ne", async () => {
    enable();
    setup([
      { id: "a", days: 3.5, log: ["welcome"] },
      { id: "b", days: 7.5, log: ["welcome"] },
      { id: "c", days: 14.5, log: ["welcome"], region: "CZ-KA" },
    ]);
    const body = await run();
    expect(subjects().sort()).toEqual([
      "a@example.com: Jak s dítětem začít první lekci",
      "b@example.com: Z učebny ke skutečnému Arduinu",
      "c@example.com: Letní tábory 2027 v Karlových Varech: termíny a cena",
    ]);
    expect(body.parentSeries).toMatchObject({ sent: 3, failed: 0 });
    for (const [mail] of send.mock.calls) {
      expect(mail.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
      expect(mail.html).toContain("/odhlasit/ucet/?t=");
    }
  });

  it("druhý běh ani souběžný běh neodešle stejný e-mail podruhé", async () => {
    enable();
    setup([{ id: "a", days: 3.5, log: ["welcome"] }]);
    await Promise.all([run(), run()]);
    await run();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("po chybě Resendu se neposílá znovu", async () => {
    enable();
    send.mockResolvedValue({ error: { message: "výpadek" } });
    setup([{ id: "a", days: 3.5, log: ["welcome"] }]);
    await run();
    await run();
    expect(send).toHaveBeenCalledTimes(1);
    expect(db.tables.email_log!.at(-1)).toMatchObject({ ok: false, error: "výpadek" });
  });

  it("komu ne: bez souhlasu, hotová lekce, samostatný účet, mimo okno", async () => {
    enable();
    setup([
      { id: "bez", days: 3.5, consent: false },
      { id: "hotovo", days: 3.5, done: true },
      { id: "sam", days: 14.5, type: "self" },
      { id: "pozde", days: 10 },
    ]);
    const result = await safeRunParentSeries({ dryRun: false });
    expect(result).toMatchObject({ sent: 0, failed: 0, noConsent: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
  });

  it("mimo spád se na tábor nezve, zůstává čekačka měst", async () => {
    enable();
    setup([
      { id: "a", days: 7.5, region: "CZ-JM", log: ["welcome"] },
      { id: "b", days: 14.5, region: "CZ-JM", log: ["welcome", "camp"] },
    ]);
    await run();
    expect(subjects()).toEqual(["a@example.com: Kam máme přijet příště?"]);
  });

  it("bez secretu pro odhlášení se neodešle ani nezapíše nic", async () => {
    enable();
    vi.stubEnv("DEVICE_LINK_SECRET", "");
    setup([{ id: "a", days: 3.5 }]);
    expect(await safeRunParentSeries({ dryRun: false })).toMatchObject({ sent: 0, failed: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
  });

  it("nácvik nasucho vypíše plán a nic neudělá", async () => {
    enable();
    setup([{ id: "abc", days: 3.5, log: ["welcome"] }]);
    const body = await run("?dryRun=1");
    expect(body.parentSeries.plan).toEqual([{ email: "ab***@example.com", step: "novi-1-lekce" }]);
    expect(send).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
  });

  it("po posledním termínu se na tábor nezve", async () => {
    enable();
    setup([{ id: "a", days: 7.5 }, { id: "b", days: 14.5 }]);
    const late = new Date("2027-08-20T09:00:00Z");
    for (const p of db.tables.parents!) {
      p.onboarding_completed_at = new Date(
        late.getTime() - (p.id === "a" ? 7.5 : 14.5) * DAY,
      ).toISOString();
    }
    expect(await safeRunParentSeries({ dryRun: false, now: late })).toMatchObject({ sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
