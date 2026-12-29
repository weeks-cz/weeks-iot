import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  user: null as { id: string } | null,
  session: null as object | null,
}));
const insert = vi.hoisted(() => vi.fn<(row: { type: string }) => Promise<void>>(async () => {}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: auth.user } }),
      getSession: async () => ({ data: { session: auth.session } }),
    },
    from: () => ({ insert }),
  }),
}));

import { EVENT, track } from "../track";

const NEW = [EVENT.LESSON_ENGAGED, EVENT.LESSON_STEP, EVENT.LESSON_RUN];
const sent = () => insert.mock.calls.map(([row]) => row.type);

describe("kroky lekce se měří jen u nepřihlášených", () => {
  beforeEach(() => {
    insert.mockClear();
    auth.user = null;
    auth.session = null;
  });

  it("nepřihlášený pošle všechny tři", async () => {
    for (const name of NEW) await track(name, { lesson: "rozsvit-ledku" });
    expect(sent()).toEqual(NEW);
  });

  it("přihlášený nepošle žádnou, ani anonymně; dosavadní události ano", async () => {
    auth.user = { id: "rodic" };
    auth.session = {};
    for (const name of NEW) await track(name, { lesson: "rozsvit-ledku" });
    expect(insert).not.toHaveBeenCalled();

    await track(EVENT.LESSON_START, {});
    await track(EVENT.LESSON_COMPLETE, {});
    expect(sent()).toEqual([EVENT.LESSON_START, EVENT.LESSON_COMPLETE]);
  });

  it("přihlášený s výpadkem sítě se nevydává za nepřihlášeného", async () => {
    auth.session = {};
    for (const name of NEW) await track(name, {});
    expect(insert).not.toHaveBeenCalled();
  });
});
