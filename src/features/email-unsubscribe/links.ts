import "server-only";
import { SITE } from "@/lib/site";
import type { EmailTemplate } from "@/lib/email/templates";
import {
  requestTokenSecret,
  signRequestId,
  verifyRequestToken,
} from "@/features/device-link/token";

/**
 * Odhlášení z obchodních sdělení účtu jedním kliknutím.
 *
 * Token je podepsané id rodiče (`<uuid>.<hmac>`, účel `account-unsub`).
 * Neexpiruje: odkaz ve starém e-mailu musí odhlásit i za rok. Uniklý odkaz
 * umí jedinou věc – odvolat souhlas s obchodními sděleními toho účtu.
 *
 * Dvě adresy, protože je volají dva různí klienti:
 *  - stránka `/odhlasit/ucet/` pro člověka: GET nic nemění (skenery
 *    a náhledy odkazy otevírají předem), odhlásí až tlačítko;
 *  - `/api/odhlasit/` pro poštovního klienta (RFC 8058): tlačítko
 *    „Odhlásit“ vedle odesílatele pošle POST bez cookies a bez potvrzení.
 */

export const UNSUBSCRIBE_LABEL = "Nechci další e-maily";

export const MARKETING_FOOTNOTE =
  "Tohle je obchodní sdělení. Odhlásit se můžete odkazem níže, nebo v sekci Účet → Souhlasy.";

export function signAccountUnsubscribe(parentId: string, secret: string): string {
  return signRequestId(parentId, secret, "account-unsub");
}

/** Id rodiče, nebo null při špatném tvaru či podpisu. */
export function verifyAccountUnsubscribe(token: string, secret: string): string | null {
  return verifyRequestToken(token, secret, "account-unsub");
}

/** Stránka s tlačítkem – odkaz v těle e-mailu. */
export function accountUnsubscribePage(token: string, origin: string = SITE.url): string {
  const url = new URL("/odhlasit/ucet/", origin);
  url.searchParams.set("t", token);
  return url.toString();
}

/**
 * Adresa pro hlavičku List-Unsubscribe. Lomítko na konci je nutné:
 * `trailingSlash: true` by jinak odpovědělo přesměrováním a poštovní
 * klienti POST přesměrování nenásledují.
 */
export function accountUnsubscribeEndpoint(token: string, origin: string = SITE.url): string {
  const url = new URL("/api/odhlasit/", origin);
  url.searchParams.set("t", token);
  return url.toString();
}

/** Hlavičky pro jedno kliknutí ve schránce (Gmail, Yahoo, Apple Mail). */
export function unsubscribeHeaders(token: string, origin: string = SITE.url): Record<string, string> {
  return {
    "List-Unsubscribe": `<${accountUnsubscribeEndpoint(token, origin)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/**
 * Obchodní sdělení s odkazem na odhlášení a hlavičkami. Drobný text pod
 * tlačítkem se mění, protože už neodkazuje jen na Účet → Souhlasy.
 */
export function withAccountUnsubscribe(
  template: EmailTemplate,
  token: string,
  origin: string = SITE.url,
): { template: EmailTemplate; headers: Record<string, string> } {
  return {
    template: {
      ...template,
      content: {
        ...template.content,
        footnote: MARKETING_FOOTNOTE,
        secondaryLink: { label: UNSUBSCRIBE_LABEL, url: accountUnsubscribePage(token, origin) },
      },
    },
    headers: unsubscribeHeaders(token, origin),
  };
}

/**
 * Token pro rodiče, nebo null, když chybí secret. Cron pak pošle e-mail
 * jako dřív (jen s odkazem na Účet → Souhlasy) a chybu zaloguje – výpadek
 * proměnné nemá zastavit celou sekvenci.
 */
export function accountUnsubscribeToken(parentId: string): string | null {
  try {
    return signAccountUnsubscribe(parentId, requestTokenSecret());
  } catch (err) {
    console.error(
      "[odhlaseni-uctu] Chybí secret, e-mail jde bez odkazu na odhlášení:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
