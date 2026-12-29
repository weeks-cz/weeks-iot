import { describe, expect, it, vi } from "vitest";
import { MARKETING_TEXT } from "@/features/consent/texts";
import { signRequestId } from "@/features/device-link/token";
import { signAccountUnsubscribe } from "../links";
import { unsubscribeAccount, type AccountUnsubscribeStore } from "../unsubscribe";

const SECRET = "test-secret-aaaaaaaaaaaaaaaaaaaaaaaa";
const PARENT = "7c1d2e3f-4a5b-4c6d-8e9f-0123456789ab";
const TOKEN = signAccountUnsubscribe(PARENT, SECRET);
const CTX = { ip: "1.2.3.4", userAgent: "UA" };

function setup(opts: { consent?: boolean | null; readFails?: boolean; insertFails?: boolean } = {}) {
  const store = {
    hasMarketingConsent: vi.fn(async (..._a: unknown[]) => {
      if (opts.readFails) throw new Error("db");
      return opts.consent === undefined ? true : opts.consent;
    }),
    insertWithdrawal: vi.fn(async (..._a: unknown[]) => !opts.insertFails),
    logRevoked: vi.fn(async (..._a: unknown[]) => {}),
  } satisfies AccountUnsubscribeStore;
  return { store, deps: { store, secret: () => SECRET } };
}

describe("odhlášení účtu z obchodních sdělení", () => {
  it("platný token se souhlasem: nový řádek ledgeru s granted = false", async () => {
    const { store, deps } = setup();
    expect(await unsubscribeAccount(TOKEN, CTX, deps)).toBe("done");
    expect(store.insertWithdrawal).toHaveBeenCalledWith({
      parent_id: PARENT,
      child_id: null,
      kind: "marketing",
      version: MARKETING_TEXT.version,
      text_snapshot: MARKETING_TEXT.full,
      granted: false,
      ip: "1.2.3.4",
      user_agent: "UA",
    });
    expect(store.logRevoked).toHaveBeenCalledWith(PARENT, MARKETING_TEXT.version);
  });

  it("souhlas už odvolaný nebo účet smazaný: hotovo, ale bez zápisu", async () => {
    for (const consent of [false, null]) {
      const { store, deps } = setup({ consent });
      expect(await unsubscribeAccount(TOKEN, CTX, deps)).toBe("already");
      expect(store.insertWithdrawal).not.toHaveBeenCalled();
    }
  });

  it("podvržený token, cizí podpis nebo token odkazu na počítač neprojde", async () => {
    const forged = `${PARENT}.${"A".repeat(43)}`;
    const deviceLinkToken = signRequestId(PARENT, SECRET, "unsub");
    const otherSecret = signAccountUnsubscribe(PARENT, "jiny-secret-bbbbbbbbbbbbbbbbbbbbbbbb");
    for (const token of [forged, deviceLinkToken, otherSecret, "nesmysl", ""]) {
      const { store, deps } = setup();
      expect(await unsubscribeAccount(token, CTX, deps)).toBe("invalid");
      expect(store.hasMarketingConsent).not.toHaveBeenCalled();
    }
  });

  it("bez secretu nic neověří (fail-closed)", async () => {
    const { store } = setup();
    const result = await unsubscribeAccount(TOKEN, CTX, {
      store,
      secret: () => {
        throw new Error("chybí");
      },
    });
    expect(result).toBe("invalid");
  });

  it("chyba čtení není „už odhlášeno“", async () => {
    const { store, deps } = setup({ readFails: true });
    expect(await unsubscribeAccount(TOKEN, CTX, deps)).toBe("error");
    expect(store.insertWithdrawal).not.toHaveBeenCalled();
  });

  it("nezapsaný doklad je chyba a neměří se", async () => {
    const { store, deps } = setup({ insertFails: true });
    expect(await unsubscribeAccount(TOKEN, CTX, deps)).toBe("error");
    expect(store.logRevoked).not.toHaveBeenCalled();
  });
});
