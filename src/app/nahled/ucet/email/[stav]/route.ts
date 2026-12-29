import { withAccountUnsubscribe } from "@/features/email-unsubscribe/links";
import { lessonPreviewAllowed } from "@/features/lessons/preview";
import { previewReport, previewState } from "@/features/parent-overview/preview";
import { renderEmail } from "@/lib/email/layout";
import { monthlyReportEmail } from "@/lib/email/monthly-report";

/** Měsíční e-mail jako HTML v prohlížeči. Nic neposílá, na produkci 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ stav: string }> }) {
  const notFound = () => new Response("Nenalezeno", { status: 404 });
  if (!lessonPreviewAllowed()) return notFound();

  const state = previewState((await params).stav);
  const report = state && monthlyReportEmail(previewReport(state));
  if (!report) return notFound();

  /* Token je schválně neplatný: odkaz v náhledu nesmí nikoho odhlásit. */
  const { template } = withAccountUnsubscribe(report, "nahled");
  return new Response(renderEmail(template.content), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
