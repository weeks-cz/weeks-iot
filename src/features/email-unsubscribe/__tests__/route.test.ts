import { beforeEach, describe, expect, it, vi } from "vitest";

const unsubscribeAccount = vi.fn();
vi.mock("@/features/email-unsubscribe/unsubscribe", () => ({
  unsubscribeAccount: (...args: unknown[]) => unsubscribeAccount(...args),
}));

import { GET, POST } from "@/app/api/odhlasit/route";

const URL_WITH_TOKEN = "https://ucebna.example/api/odhlasit/?t=abc.def";

describe("/api/odhlasit – jedno kliknutí ze schránky", () => {
  beforeEach(() => unsubscribeAccount.mockReset());

  it("POST odhlásí bez cookies a bez potvrzení", async () => {
    unsubscribeAccount.mockResolvedValue("done");
    const res = await POST(
      new Request(URL_WITH_TOKEN, {
        method: "POST",
        body: "List-Unsubscribe=One-Click",
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "Gmail" },
      }),
    );
    expect(res.status).toBe(200);
    expect(unsubscribeAccount).toHaveBeenCalledWith("abc.def", { ip: null, userAgent: "Gmail" });
  });

  it("už odhlášený je taky 200, neplatný 400, chyba 500", async () => {
    for (const [result, status] of [["already", 200], ["invalid", 400], ["error", 500]] as const) {
      unsubscribeAccount.mockResolvedValue(result);
      const res = await POST(new Request(URL_WITH_TOKEN, { method: "POST" }));
      expect(res.status).toBe(status);
    }
  });

  it("POST bez tokenu se ani nepokusí odhlásit", async () => {
    const res = await POST(new Request("https://ucebna.example/api/odhlasit/", { method: "POST" }));
    expect(res.status).toBe(400);
    expect(unsubscribeAccount).not.toHaveBeenCalled();
  });

  it("GET nic nemění, jen pošle na stránku s tlačítkem", async () => {
    const res = await GET(new Request(URL_WITH_TOKEN));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://ucebna.example/odhlasit/ucet/?t=abc.def");
    expect(unsubscribeAccount).not.toHaveBeenCalled();
  });
});
