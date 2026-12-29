import { CAMP_CITIES, campUrl } from "@/lib/camp-offer";
import { SITE } from "@/lib/site";
import type { CampOffer } from "@/features/camp/offer";
import { lessonNote } from "@/features/parent-overview/lesson-notes";
import type { EmailContent } from "./layout";
import type { EmailTemplate } from "./templates";

/**
 * Měsíční e-mail rodiči: co dítě za měsíc dokončilo.
 *
 * ŠABLONA BEZ ODESÍLÁNÍ. Cron ji nevolá a nic ji neposílá; vidět je jen
 * v náhledu `/nahled/ucet`. Než se zapojí, musí platit:
 *  - jde JEN účtům se souhlasem s obchodními sděleními (zve na tábor)
 *    a obalí se `withAccountUnsubscribe`,
 *  - je ověřené, že znění souhlasu pokrývá i zprávu o pokroku dítěte,
 *  - dvojímu odeslání brání klíč `report:RRRR-MM` v `email_log`.
 *
 * Jeden e-mail za účet. Měsíc bez hotové lekce = `null`, nic se neposílá:
 * zpráva „nic se nestalo“ by jen vyčítala.
 *
 * Rod dítěte neznáme, věty ho nesmí potřebovat.
 */

const NBSP = "\u00a0";

/** [za co? (4. pád), v čem? (6. pád)] */
const MONTHS: readonly (readonly [string, string])[] = [
  ["leden", "lednu"],
  ["únor", "únoru"],
  ["březen", "březnu"],
  ["duben", "dubnu"],
  ["květen", "květnu"],
  ["červen", "červnu"],
  ["červenec", "červenci"],
  ["srpen", "srpnu"],
  ["září", "září"],
  ["říjen", "říjnu"],
  ["listopad", "listopadu"],
  ["prosinec", "prosinci"],
];

export interface MonthlyReportChild {
  nick: string;
  /** Slugy lekcí dokončených v tom měsíci, od nejstarší. */
  completed: readonly string[];
  /** První nedokončená lekce; null, když je hotové všechno zveřejněné. */
  next: { title: string; minutes: number | null } | null;
}

export interface MonthlyReportInput {
  /** 1–12 */
  month: number;
  children: readonly MonthlyReportChild[];
  /** Vyká se rodiči, tyká tomu, kdo se učí sám (účet `self`). */
  formal: boolean;
  /** Z `campOfferFor`. null = mimo spád nebo zavřené přihlášky, tábor se vynechá. */
  camp: CampOffer;
}

/** „3 hotové lekce“, včetně nezlomitelné mezery. */
export function doneLessons(count: number): string {
  const word =
    count === 1 ? "hotovou lekci" : count >= 2 && count <= 4 ? "hotové lekce" : "hotových lekcí";
  return `${count}${NBSP}${word}`;
}

function listCs(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} a ${items[items.length - 1]}`;
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function nextText(next: NonNullable<MonthlyReportChild["next"]>): string {
  return next.minutes ? `${next.title}, asi ${next.minutes}${NBSP}minut.` : `${next.title}.`;
}

export function monthlyReportEmail(input: MonthlyReportInput): EmailTemplate | null {
  const month = MONTHS[input.month - 1];
  if (!month) throw new Error(`Neplatný měsíc: ${input.month}`);
  const [za, v] = month;

  const active = input.children
    .map((child) => ({
      ...child,
      notes: child.completed.flatMap((slug) => lessonNote(slug) ?? []),
    }))
    .filter((child) => child.notes.length > 0);
  if (active.length === 0) return null;

  const { formal } = input;
  const only = active.length === 1 ? active[0]! : null;
  const total = active.reduce((sum, child) => sum + child.notes.length, 0);
  const details: NonNullable<EmailContent["details"]> = [];

  if (only) {
    const newest = only.notes[only.notes.length - 1]!;
    details.push(
      { label: "Co vzniklo:", text: `${sentence(listCs(only.notes.map((n) => n.built)))}.` },
      { label: formal ? "Co je nového:" : "Co nově umíš:", text: `${newest.skill}.` },
    );
    if (formal) details.push({ label: "Zkuste se zeptat:", text: `„${newest.ask}“` });
    if (only.next) details.push({ label: "Co dál:", text: nextText(only.next) });
  } else {
    for (const child of active) {
      details.push({
        label: `${child.nick}:`,
        text:
          `${listCs(child.notes.map((n) => n.built))}.` +
          (child.next ? ` Co dál: ${nextText(child.next)}` : ""),
      });
    }
  }

  const heading = only
    ? formal
      ? `${only.nick} má za ${za} ${doneLessons(total)}`
      : `Máš za ${za} ${doneLessons(total)}`
    : `Za ${za} máte doma ${doneLessons(total)}`;

  const { camp } = input;
  const where = camp?.city ? CAMP_CITIES[camp.city].locative : "v Praze a v Karlových Varech";

  return {
    subject: only && formal ? `${only.nick} v učebně: co vzniklo v ${v}` : `Učebna: co vzniklo v ${v}`,
    content: {
      preheader: `${sentence(listCs(active.flatMap((c) => c.notes.map((n) => n.built)).slice(0, 3)))}.`,
      heading,
      paragraphs: [],
      details,
      button: {
        label: "Ukázat výrobky",
        url: `${SITE.url}/ucet/?utm_source=ucebna&utm_medium=email&utm_campaign=mesicni-prehled`,
      },
      ...(camp
        ? {
            afterButton: {
              text: `Se skutečným Arduinem a lektorem u stolu se staví na příměstském táboře Weeks ${where}.`,
              link: {
                label: camp.kind === "soon" ? "Dát mi vědět o termínech" : "Podívat se na termíny",
                url: campUrl(
                  camp.city,
                  "utm_source=ucebna&utm_medium=email&utm_campaign=mesicni-prehled&utm_content=tabor",
                ),
              },
            },
          }
        : {}),
      footnote: formal
        ? "Tohle je obchodní sdělení. Odhlásíte se jedním tlačítkem v sekci Účet → Souhlasy."
        : "Tohle je obchodní sdělení. Odhlásíš se jedním tlačítkem v sekci Účet → Souhlasy.",
    },
  };
}
