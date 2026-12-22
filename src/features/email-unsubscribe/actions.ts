"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp } from "@/lib/rate-limit";
import type { ActionState } from "@/features/actions";
import {
  INVALID_LINK_MESSAGE,
  UNSUBSCRIBE_FAILED_MESSAGE,
} from "@/features/device-link/messages";
import { ACCOUNT_UNSUBSCRIBED_MESSAGE } from "./messages";
import { unsubscribeAccount } from "./unsubscribe";

/* Token je `<uuid>.<base64url hmac>`; strop jen proti zbytečně dlouhému vstupu. */
const tokenSchema = z.string().trim().min(1).max(200);

/** Tlačítko na stránce `/odhlasit/ucet/`. Logika i zápis jsou v `unsubscribe.ts`. */
export async function unsubscribeAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = tokenSchema.safeParse(formData.get("t"));
  if (!parsed.success) return { error: INVALID_LINK_MESSAGE };

  const requestHeaders = await headers();
  const result = await unsubscribeAccount(parsed.data, {
    ip: clientIp(requestHeaders),
    userAgent: requestHeaders.get("user-agent")?.slice(0, 500) ?? null,
  });

  if (result === "invalid") return { error: INVALID_LINK_MESSAGE };
  if (result === "error") return { error: UNSUBSCRIBE_FAILED_MESSAGE };
  return { success: ACCOUNT_UNSUBSCRIBED_MESSAGE };
}
