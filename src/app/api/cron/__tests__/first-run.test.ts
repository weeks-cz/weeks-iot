import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Co udělá PRVNÍ běh cronu, který od nasazení nikdy neproběhl.
 *
 * Celá routa nad databází v paměti: dotazy se opravdu filtrují, Resend je
 * nahrazený. Data jsou umělá, jen počty a data odpovídají stavu z 29. 12. 2026
 * (18 dokončených účtů, poslední z 11. 12., dvě uvítání v logu).
 */
type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
const send = vi.fn();

function query(table: string) {
  const filters: Array<(r: Row) => boolean> = [];
  let write: { op: "insert" | "update"; row: Row } | null = null;
  const value = (r: Row, k: string) =>
    k.split(".").reduce<unknown>((v, p) => (v as Row | undefined)?.[p], r) ?? null;
  const where = (f: (r: Row) => boolean) => (filters.push(f), chain);
  const run = () => {
    const rows = (tables[table] ??= []);
    if (write?.op === "insert") {
      const { row } = write;
      if (rows.some((r) => r.parent_id === row.parent_id && r.step === row.step)) {
        return { data: null, error: { code: "23505", message: "duplicate" } };
      }
      rows.push({ ...row });
      return { data: null, error: null };
    }
    const hit = rows.filter((r) => filters.every((f) => f(r)));
    if (write) for (const r of hit) Object.assign(r, write.row);
    return { data: hit.map((r) => ({ ...r })), error: null };
  };
  const chain = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    insert: (row: Row) => ((write = { op: "insert", row }), chain),
    update: (row: Row) => ((write = { op: "update", row }), chain),
    eq: (k: string, v: unknown) => where((r) => value(r, k) === v),
    in: (k: string, v: unknown[]) => where((r) => v.includes(value(r, k))),
    is: (k: string, v: unknown) => where((r) => value(r, k) === v),
    not: (k: string, _is: string, v: unknown) => where((r) => value(r, k) !== v),
    gte: (k: string, v: string) => where((r) => String(value(r, k)) >= v),
    lte: (k: string, v: string) => where((r) => String(value(r, k)) <= v),
    lt: (k: string, v: string) => where((r) => String(value(r, k)) < v),
    /* Jediné `or` v téhle cestě: předvýběr řádků k anonymizaci. */
    or: () => where((r) => r.marketing_consent === false || r.unsubscribed_at !== null),
    then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) =>
      Promise.resolve().then(run).then(ok, no),
  };
  return chain;
}

vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));
vi.mock("@/lib/supabase/server", () => ({
  /* Souhlas mají schválně všichni: nejhorší možný případ pro odesílání. */
  createServiceClient: () => ({ from: query, rpc: async () => ({ data: true, error: null }) }),
}));

import { GET } from "../email-sequence/route";

const DAY = 86_400_000;
const FIRST_RUN = new Date("2026-12-30T09:00:00Z");
const LAST_ACCOUNT = new Date("2026-12-11T20:00:00Z").getTime();

const request = (id: string, createdAt: Date, over: Row = {}): Row => ({
  id: `00000000-0000-4000-8000-${id.padStart(12, "0")}`,
  email: `zadost${id}@example.com`,
  marketing_consent: true,
  sent_at: createdAt.toISOString(),
  opened_at: null,
  reminder_sent_at: null,
  unsubscribed_at: null,
  anonymized_at: null,
  send_error: null,
  created_at: createdAt.toISOString(),
  ...over,
});
const before = (days: number, now = FIRST_RUN) => new Date(now.getTime() - days * DAY);

const run = async (query = "") =>
  (
    await GET(
      new Request(`https://ucebna.example/api/cron/email-sequence/${query}`, {
        headers: { authorization: "Bearer cron" },
      }),
    )
  ).json();
const recipients = () => send.mock.calls.map(([m]) => m.to);

beforeEach(() => {
  vi.useFakeTimers({ now: FIRST_RUN, toFake: ["Date"] });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.stubEnv("CRON_SECRET", "cron");
  vi.stubEnv("RESEND_API_KEY", "test");
  vi.stubEnv("DEVICE_LINK_SECRET", "tajne");
  send.mockReset().mockResolvedValue({ error: null });
  /* 18 účtů po šesti dnech zpátky od 11. 12. – nejstarší z 31. 8. */
  const parents = Array.from({ length: 18 }, (_, i) => ({
    id: `p${i}`,
    email: `rodic${i}@example.com`,
    account_type: "guardian",
    region_code: "CZ-PR",
    onboarding_completed_at: new Date(LAST_ACCOUNT - i * 6 * DAY).toISOString(),
    deletion_requested_at: null,
  }));
  tables = {
    parents,
    children: parents.map((p) => ({ id: `c-${p.id}`, parent_id: p.id, nick: "Robo", archived_at: null })),
    regions: [{ code: "CZ-PR", is_camp_catchment: true }],
    progress: [],
    lessons: [],
    email_log: [
      { parent_id: "p16", step: "welcome", ok: true },
      { parent_id: "p17", step: "welcome", ok: true },
    ],
    device_link_requests: [],
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("první běh po opravě cesty cronu", () => {
  it("18 stávajících účtů: žádný e-mail, 52 kroků zapsaných jako prošvihnuté", async () => {
    expect(await run()).toMatchObject({ sent: 0, failed: 0, skipped: 0, missed: 52 });
    expect(send).not.toHaveBeenCalled();
    const added = tables.email_log!.slice(2);
    expect(added).toHaveLength(52);
    expect(added.every((r) => r.ok === false && String(r.error).startsWith("prošvihnuto"))).toBe(true);
  });

  it("druhý běh už nedělá nic", async () => {
    await run();
    expect(await run()).toMatchObject({ sent: 0, missed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("dryRun=1 ukáže stejné počty, ale nic neodešle a nezmění", async () => {
    tables.device_link_requests = [
      request("1", before(3)),
      request("2", before(95), { marketing_consent: false }),
    ];
    const snapshot = JSON.stringify(tables);
    expect(await run("?dryRun=1")).toMatchObject({
      dryRun: true,
      sent: 0,
      missed: 52,
      deviceLink: { reminded: 1, anonymized: 1 },
    });
    expect(send).not.toHaveBeenCalled();
    expect(JSON.stringify(tables)).toBe(snapshot);
  });

  it("sekvence začne jen účtům, které jsou v okně kroku", async () => {
    tables.parents!.push({
      ...tables.parents![0]!,
      id: "novy",
      email: "novy@example.com",
      onboarding_completed_at: before(0.5).toISOString(),
    });
    tables.children!.push({ id: "c-novy", parent_id: "novy", nick: "Robo", archived_at: null });
    await run();
    expect(recipients()).toEqual(["novy@example.com"]);
  });

  it("odkaz na počítač: žádost starší než 7 dní připomínku nedostane", async () => {
    tables.device_link_requests = [7.01, 8, 14, 21, 40].map((d, i) =>
      request(String(i + 1), before(d)),
    );
    expect((await run()).deviceLink).toMatchObject({ reminded: 0, anonymized: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("odkaz na počítač: v okně 2 až 7 dní odejde jedna připomínka, podruhé nic", async () => {
    tables.device_link_requests = [
      request("1", before(1)),
      request("2", before(3)),
      request("3", before(3), { marketing_consent: false }),
      request("4", before(30)),
    ];
    expect((await run()).deviceLink).toMatchObject({ reminded: 1 });
    await run();
    expect(recipients()).toEqual(["zadost2@example.com"]);
  });

  it("anonymizace: 30. 12. 2026 není co mazat, první žádosti (19. 11.) dozrají 17. 2. 2027", async () => {
    const launch = new Date("2026-11-19T22:00:00Z");
    tables.device_link_requests = [request("1", launch, { marketing_consent: false })];
    expect((await run()).deviceLink).toMatchObject({ anonymized: 0 });

    vi.setSystemTime(new Date("2027-02-18T09:00:00Z"));
    expect((await run()).deviceLink).toMatchObject({ anonymized: 1, reminded: 0 });
    expect(tables.device_link_requests[0]).toMatchObject({ email: null });
    expect(send).not.toHaveBeenCalled();
  });
});
