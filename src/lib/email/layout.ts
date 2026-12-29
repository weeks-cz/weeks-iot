import { CONTROLLER, SITE } from "@/lib/site";

/**
 * Základ e-mailové šablony.
 *
 * E-mailové klienty jsou zaseklé někde u HTML 4: žádný flexbox, žádný grid,
 * u Outlooku ani pořádný `<style>` v hlavičce. Proto tabulkové rozvržení
 * a inline styly — vypadá to jako krok zpět, ale je to jediné, co spolehlivě
 * projde Gmailem, Seznamem i Outlookem zároveň.
 *
 * Písma jsou systémová schválně: webfont si stejně většina klientů
 * nenačte a fallback by pak vypadal hůř než rovnou dobře zvolený systémový.
 */

const INK = "#0c0e1a";
const INK_500 = "#4a4f6a";
const PAPER = "#fafaf7";
const CTA = "#f59e0b";

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface EmailButton {
  label: string;
  url: string;
}

/** Obrázek pod nadpisem. Absolutní adresa, JPG nebo PNG (Outlook neumí WebP). */
export interface EmailImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/** Řádek přehledu, třeba termín: „12.–16. července“, název, místo. */
export interface EmailRow {
  label: string;
  title: string;
  detail: string;
}

export interface EmailContent {
  /** Obrázek mezi nadpisem a textem. E-mail musí dávat smysl i bez něj. */
  image?: EmailImage;
  /** Přehled za odstavci. */
  rows?: EmailRow[];
  /** Odstavce za přehledem, před tlačítkem. */
  closing?: string[];
  preheader: string;
  heading: string;
  /** Odstavce. Prochází escapováním — HTML se sem nevkládá. */
  paragraphs: string[];
  /** Odstavce s tučným začátkem, za `paragraphs`. Popisek je včetně dvojtečky. */
  details?: { label: string; text: string }[];
  button?: EmailButton;
  /** Věta s odkazem pod tlačítkem. Pro druhou, vedlejší akci. */
  afterButton?: { text: string; link: { label: string; url: string } };
  /** Drobný text pod tlačítkem, typicky platnost odkazu. */
  footnote?: string;
  /** Druhotný odkaz pod drobným textem, typicky odhlášení. Popisek i URL se escapují. */
  secondaryLink?: { label: string; url: string };
}

function paragraphHtml(text: string): string {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK_500};">${escapeHtml(text)}</p>`;
}

/* Pozadí a písmo na obrázku platí pro `alt`: blokované obrázky jsou ve
   schránkách běžné a popisek pak musí být čitelný. */
function imageHtml(image: EmailImage | undefined): string {
  if (!image) return "";
  return `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" width="${image.width}" height="${image.height}"
       style="display:block;width:100%;max-width:${image.width}px;height:auto;margin:0 0 20px;border:0;border-radius:4px;background:${PAPER};font-size:14px;line-height:1.5;color:${INK_500};">`;
}

function rowsHtml(rows: EmailRow[] | undefined): string {
  if (!rows?.length) return "";
  const cells = rows
    .map(
      ({ label, title, detail }) =>
        `<tr><td style="padding:12px 0;border-top:1px solid rgba(12,14,26,0.12);font-size:16px;line-height:1.5;color:${INK_500};">
           <span style="white-space:nowrap;font-weight:700;color:${INK};">${escapeHtml(label)}</span><br>
           <span style="color:${INK};">${escapeHtml(title)}</span><br>
           <span style="font-size:14px;">${escapeHtml(detail)}</span>
         </td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
       style="margin:0 0 20px;border-bottom:1px solid rgba(12,14,26,0.12);">${cells}</table>`;
}

/** Přehled a závěrečné odstavce. Bez nich prázdný řetězec. */
function overviewHtml(content: EmailContent): string {
  return rowsHtml(content.rows) + (content.closing ?? []).map(paragraphHtml).join("");
}

function overviewText(content: EmailContent): string[] {
  const rows = (content.rows ?? []).map((r) => `${r.label}: ${r.title}, ${r.detail}`);
  return [...(rows.length ? ["", ...rows, ""] : []), ...(content.closing ?? [])];
}

export function renderEmail(content: EmailContent): string {
  const { preheader, heading, paragraphs, details, button, afterButton, footnote, secondaryLink } =
    content;

  const body = imageHtml(content.image) + paragraphs
    .map(
      (text) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK_500};">${escapeHtml(text)}</p>`,
    )
    .join("") + overviewHtml(content);

  const detailsHtml = (details ?? [])
    .map(
      ({ label, text }) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK_500};"><strong style="color:${INK};">${escapeHtml(label)}</strong> ${escapeHtml(text)}</p>`,
    )
    .join("");

  const afterButtonHtml = afterButton
    ? `<p style="margin:8px 0 16px;font-size:16px;line-height:1.6;color:${INK_500};">${escapeHtml(afterButton.text)}
         <a href="${escapeHtml(afterButton.link.url)}" style="color:${INK};font-weight:600;text-decoration:underline;">${escapeHtml(afterButton.link.label)}</a>
       </p>`
    : "";

  const buttonHtml = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
         <tr><td style="border-radius:6px;background:${CTA};border:1px solid ${INK};">
           <a href="${escapeHtml(button.url)}"
              style="display:inline-block;padding:14px 28px;font-family:${FONT};
                     font-size:16px;font-weight:600;color:${INK};text-decoration:none;">
             ${escapeHtml(button.label)}
           </a>
         </td></tr>
       </table>
       <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:${INK_500};">
         Kdyby tlačítko nefungovalo, zkopírujte si tenhle odkaz do prohlížeče:
       </p>
       <p style="margin:0 0 16px;font-size:13px;line-height:1.5;word-break:break-all;">
         <a href="${escapeHtml(button.url)}" style="color:#4f46e5;">${escapeHtml(button.url)}</a>
       </p>`
    : "";

  const footnoteHtml = footnote
    ? `<p style="margin:0;font-size:13px;line-height:1.5;color:${INK_500};">${escapeHtml(footnote)}</p>`
    : "";

  const secondaryHtml = secondaryLink
    ? /* Oddělené čarou a tmavší než poznámka: odhlášení se nesmí ztratit
         v šedé patičce (živý test 19. 11. 2026 – rodič ho nenašel). */
      `<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid rgba(12,14,26,0.12);font-size:14px;line-height:1.5;">
         <a href="${escapeHtml(secondaryLink.url)}" style="color:${INK};font-weight:600;text-decoration:underline;">${escapeHtml(secondaryLink.label)}</a>
       </p>`
    : "";

  return `<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${PAPER};font-family:${FONT};">
  <!-- Náhledový text: to, co se ukáže ve schránce vedle předmětu. Bez něj
       tam Gmail vytáhne první větu hlavičky, tedy obvykle "Weeks Učebna". -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="background:${PAPER};padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
             style="max-width:560px;background:#ffffff;border:1px solid rgba(12,14,26,0.15);border-radius:6px;">

        <tr><td style="padding:28px 32px 0;">
          <span style="font-size:20px;font-weight:700;color:${INK};letter-spacing:-0.02em;">Weeks</span>
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.2em;color:#4f46e5;margin-left:8px;">Učebna</span>
        </td></tr>

        <tr><td style="padding:24px 32px 32px;">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:1.25;font-weight:700;color:${INK};">
            ${escapeHtml(heading)}
          </h1>
          ${body}
          ${detailsHtml}
          ${buttonHtml}
          ${afterButtonHtml}
          ${footnoteHtml}
          ${secondaryHtml}
        </td></tr>

      </table>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
             style="max-width:560px;">
        <tr><td style="padding:20px 32px;text-align:center;">
          <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:${INK_500};">
            ${escapeHtml(CONTROLLER.name)}, IČO ${escapeHtml(CONTROLLER.ico)} ·
            <a href="mailto:${escapeHtml(CONTROLLER.email)}" style="color:${INK_500};">${escapeHtml(CONTROLLER.email)}</a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:${INK_500};">
            <a href="${escapeHtml(SITE.url)}" style="color:${INK_500};">${escapeHtml(SITE.url.replace(/^https?:\/\//, ""))}</a>
          </p>
        </td></tr>
      </table>

    </td></tr>
  </table>
</body>
</html>`;
}

/** Textová verze. Bez ní část filtrů hodnotí e-mail hůř. */
export function renderEmailText(content: EmailContent): string {
  const lines = [content.heading, "", ...content.paragraphs, ...overviewText(content)];

  for (const { label, text } of content.details ?? []) {
    lines.push("", `${label} ${text}`);
  }

  if (content.button) {
    lines.push("", `${content.button.label}: ${content.button.url}`);
  }
  if (content.afterButton) {
    const { text, link } = content.afterButton;
    lines.push("", text, `${link.label}: ${link.url}`);
  }
  if (content.footnote) {
    lines.push("", content.footnote);
  }
  if (content.secondaryLink) {
    lines.push("", `${content.secondaryLink.label}: ${content.secondaryLink.url}`);
  }

  lines.push(
    "",
    "—",
    `${CONTROLLER.name}, IČO ${CONTROLLER.ico}`,
    CONTROLLER.email,
    SITE.url,
  );

  return lines.join("\n");
}
