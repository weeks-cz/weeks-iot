import { NextResponse } from "next/server";
import { clientIp } from "@/lib/rate-limit";
import { unsubscribeAccount } from "@/features/email-unsubscribe/unsubscribe";

/**
 * Odhlášení jedním kliknutím ze schránky (RFC 8058).
 *
 * Gmail, Yahoo i Apple Mail ukazují vedle odesílatele „Odhlásit“, když
 * e-mail nese `List-Unsubscribe` s https adresou a `List-Unsubscribe-Post:
 * List-Unsubscribe=One-Click`. Po kliknutí pošle poštovní server POST na
 * tuhle adresu – bez cookies a bez dalšího potvrzení. Odhlásit musí tedy
 * POST sám; ověření je podpis tokenu.
 *
 * GET nic nemění: skenery odkazů adresy z hlaviček občas otevírají. Pošle
 * člověka na stránku s tlačítkem.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TOKEN = 200;

function tokenFrom(request: Request): string | null {
  const token = new URL(request.url).searchParams.get("t")?.trim();
  return token && token.length <= MAX_TOKEN ? token : null;
}

export async function POST(request: Request) {
  const token = tokenFrom(request);
  if (!token) return new NextResponse("Neplatný odkaz.", { status: 400 });

  const result = await unsubscribeAccount(token, {
    ip: clientIp(request.headers),
    userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
  });

  if (result === "invalid") return new NextResponse("Neplatný odkaz.", { status: 400 });
  if (result === "error") return new NextResponse("Odhlášení se nepovedlo.", { status: 500 });
  return new NextResponse("Odhlášeno.", { status: 200 });
}

export async function GET(request: Request) {
  const token = tokenFrom(request);
  const target = new URL("/odhlasit/ucet/", request.url);
  if (token) target.searchParams.set("t", token);
  return NextResponse.redirect(target, 303);
}
