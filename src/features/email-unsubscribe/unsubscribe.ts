import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { EVENT } from "@/features/analytics/events";
import { requestTokenSecret } from "@/features/device-link/token";
import { MARKETING_TEXT } from "@/features/consent/texts";
import { verifyAccountUnsubscribe } from "./links";

/**
 * Odvolání souhlasu s obchodními sděleními z odkazu v e-mailu, bez
 * přihlášení. Zápis je nový řádek ledgeru (`granted = false`), stejně jako
 * tlačítko v Účet → Souhlasy; `has_consent` pak vrací false a cron další
 * obchodní e-mail nepošle.
 */

export type AccountUnsubscribeResult = "done" | "already" | "invalid" | "error";

export type AccountWithdrawal = {
  parent_id: string;
  child_id: null;
  kind: "marketing";
  version: string;
  text_snapshot: string;
  granted: false;
  ip: string | null;
  user_agent: string | null;
};

export interface AccountUnsubscribeStore {
  /**
   * Má účet platný souhlas s obchodními sděleními? null = účet neexistuje
   * nebo je ve smazání. Chyba databáze se HAZÍ: nesmí vypadat jako „nemá“.
   */
  hasMarketingConsent(parentId: string): Promise<boolean | null>;
  /** true = doklad je v ledgeru. */
  insertWithdrawal(row: AccountWithdrawal): Promise<boolean>;
  /** Měření; selhání nic nezastaví. */
  logRevoked(parentId: string, version: string): Promise<void>;
}

export interface AccountUnsubscribeDeps {
  store: AccountUnsubscribeStore;
  secret: () => string;
}

export interface UnsubscribeContext {
  ip: string | null;
  userAgent: string | null;
}

export function supabaseAccountUnsubscribeStore(): AccountUnsubscribeStore {
  const db = createServiceClient();
  return {
    async hasMarketingConsent(parentId) {
      const { data: parent, error } = await db
        .from("parents")
        .select("id, deletion_requested_at")
        .eq("id", parentId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!parent || parent.deletion_requested_at) return null;

      const { data: consented, error: rpcError } = await db.rpc("has_consent", {
        p_parent: parentId,
        p_kind: "marketing",
      } as never);
      if (rpcError) throw new Error(rpcError.message);
      return Boolean(consented);
    },
    async insertWithdrawal(row) {
      const { error } = await db.from("consents").insert(row);
      if (error) console.error("[odhlaseni-uctu] Zápis odvolání selhal:", error.message);
      return !error;
    },
    async logRevoked(parentId, version) {
      const { error } = await db.from("learning_events").insert({
        type: EVENT.CONSENT_REVOKED,
        parent_id: parentId,
        props: { kind: "marketing", version, via: "email" },
      });
      if (error) console.error("[odhlaseni-uctu] Událost se nezapsala:", error.message);
    },
  };
}

export async function unsubscribeAccount(
  token: string,
  ctx: UnsubscribeContext,
  deps: Partial<AccountUnsubscribeDeps> = {},
): Promise<AccountUnsubscribeResult> {
  let parentId: string | null;
  try {
    parentId = verifyAccountUnsubscribe(token, (deps.secret ?? requestTokenSecret)());
  } catch (err) {
    console.error("[odhlaseni-uctu] Chybí secret:", err instanceof Error ? err.message : err);
    return "invalid";
  }
  if (!parentId) return "invalid";

  const store = deps.store ?? supabaseAccountUnsubscribeStore();

  let consented: boolean | null;
  try {
    consented = await store.hasMarketingConsent(parentId);
  } catch (err) {
    /* Chyba databáze není „už odhlášeno“: nesmíme říct, že je hotovo. */
    console.error("[odhlaseni-uctu] Čtení souhlasu selhalo:", err instanceof Error ? err.message : err);
    return "error";
  }
  /* Smazaný účet nebo souhlas už odvolaný: obchodní e-maily nechodí,
     uživateli to říkáme jako úspěch, jen se do ledgeru nic nepíše. */
  if (!consented) return "already";

  const recorded = await store.insertWithdrawal({
    parent_id: parentId,
    child_id: null,
    kind: "marketing",
    version: MARKETING_TEXT.version,
    text_snapshot: MARKETING_TEXT.full,
    granted: false,
    ip: ctx.ip,
    user_agent: ctx.userAgent,
  });
  if (!recorded) return "error";

  await store.logRevoked(parentId, MARKETING_TEXT.version);
  return "done";
}
