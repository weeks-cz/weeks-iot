import { SITE } from "@/lib/site";
import { CAMP_CITIES, campUrl, type CampCity } from "@/lib/camp-offer";
import type { EmailTemplate } from "@/lib/email/templates";
import { DEPOSIT, depositAvailable, formatKc, type CampTerm } from "./camps";

/**
 * Tři e-maily pro nové rodiče. Obchodní sdělení: posílají se jen se
 * souhlasem s novinkami a patičku s odhlášením přidává `withAccountUnsubscribe`.
 *
 * Nejsou v nich údaje dítěte (přezdívka, postup): souhlas zákonného zástupce
 * jejich použití k reklamě vylučuje. Proto „dítě“, ne jméno.
 *
 * Fakta o lekcích jsou z `features/lessons/content` (zveřejněné kurzy 1 a 2),
 * fakta o táborech z weeks.cz.
 *
 * Nezlomitelná mezera se píše jako `\u00a0` v obyčejném řetězci. Dvě šablony
 * s konstantou v `${}` se nesmí sčítat přes `+`: sestavení z první z nich
 * zahodí konec (viz `scripts/check-build-text.mjs`).
 */

const utm = (content: string) =>
  `utm_source=ucebna&utm_medium=email&utm_campaign=novi-rodice&utm_content=${content}`;

export function firstLessonEmail(): EmailTemplate {
  return {
    subject: "Jak s\u00a0dítětem začít první lekci",
    content: {
      preheader: "Asi 20\u00a0minut, nic se neinstaluje.",
      heading: "Jak s\u00a0dítětem začít první lekci",
      paragraphs: [
        "Dobrý den,",
        "první lekce se jmenuje Rozsviť LEDku. Dítě v\u00a0ní na obrazovce propojí Arduino, " +
          "rezistor a\u00a0LED a\u00a0krátkým programem ji rozsvítí. Trvá asi 20\u00a0minut.",
        "Nejlíp se skládá na počítači nebo notebooku s\u00a0myší, první lekce jde ale dodělat " +
          "i\u00a0na telefonu. Nic se neinstaluje a\u00a0žádné součástky kupovat nemusíte.",
        "Programovat umět nemusíte ani vy. Program se skládá z\u00a0bloků a\u00a0když se dítě " +
          "zasekne, lekce mu poradí. Zkuste se ho na konci zeptat, proč v\u00a0obvodu musí být rezistor.",
      ],
      button: {
        label: "Otevřít první lekci",
        url: `${SITE.url}/kurz/iot/rozsvit-ledku/?${utm("prvni-lekce")}`,
      },
    },
  };
}

export function campPreviewEmail(): EmailTemplate {
  return {
    subject: "Z\u00a0učebny ke skutečnému Arduinu",
    content: {
      preheader: "Co si dítě odnese z\u00a0lekcí a\u00a0co se dělá na táboře.",
      heading: "Z\u00a0učebny ke skutečnému Arduinu",
      image: {
        src: `${SITE.url}/email/obvod-s-led.jpg`,
        alt: "Skutečný obvod s\u00a0červenou a\u00a0zelenou LED na nepájivém poli",
        width: 496,
        height: 310,
      },
      paragraphs: [
        "Dobrý den,",
        "první kurz v\u00a0učebně má sedm lekcí. Dítě v\u00a0nich postaví třeba semafor, bzučák na tlačítko " +
          "a\u00a0noční světlo, které se rozsvítí samo, když se setmí. Druhý kurz má pět lekcí " +
          "a\u00a0končí chytrou lampičkou.",
        "Dítě se naučí zapojit obvod a\u00a0napsat program, který čte tlačítko nebo senzor. " +
          "Co už má hotové a\u00a0co umí, uvidíte po přihlášení ve svém účtu.",
        "Na letním táboře Weeks má Arduino opravdu v\u00a0ruce. Na táboře 3D tisku a\u00a0elektroniky " +
          "děti první tři dny modelují a\u00a0tisknou vlastní návrhy, ve čtvrtek a\u00a0v\u00a0pátek " +
          "zapojují a\u00a0programují. Výtisky si odvezou domů a\u00a0na konci týdne je malá výstava pro rodiče.",
        "Tábor je i\u00a0pro úplné začátečníky. Kdo už něco umí, dostane náročnější zadání.",
      ],
      button: {
        label: "Podívat se na program tábora",
        url: `https://weeks.cz/tabory/3d-tisk-a-elektronika?${utm("ukazka-tabora")}`,
      },
    },
  };
}

export function campTermsEmail(p: {
  city: CampCity;
  /** Neprázdný seznam z `openTerms`. */
  terms: readonly CampTerm[];
  now: Date;
}): EmailTemplate {
  const { locative } = CAMP_CITIES[p.city];
  const heading = `Letní tábory 2027 ${locative.replace(/^v /, "v\u00a0")}`;
  const prices = [...new Set(p.terms.map((t) => t.priceKc))].sort((a, b) => a - b);
  /* Různé ceny se píšou „od“; dnes je jedna. */
  const price = `${prices.length > 1 ? "od " : ""}${formatKc(prices[0]!)}`;

  const deposit = formatKc(DEPOSIT.amountKc);

  return {
    subject: `${heading}: termíny a\u00a0cena`,
    content: {
      preheader: `Týden za ${price}, oběd i\u00a0materiál v\u00a0ceně.`,
      heading,
      paragraphs: [
        "Dobrý den,",
        "posíláme termíny, na které teď přijímáme přihlášky. Tábory jsou příměstské, " +
          "od pondělí do pátku od 8:30 do 16:30, pro děti od 9 do 15\u00a0let.",
      ],
      rows: p.terms.map((t) => ({ label: t.dates, title: t.name, detail: t.place })),
      closing: [
        `Týden stojí ${price}. V\u00a0ceně je program s\u00a0lektory, oběd, pitný režim ` +
          "a\u00a0materiál. Svačiny si děti nosí vlastní.",
        ...(depositAvailable(p.now)
          ? [
              `Místo celé částky můžete nejdřív zaplatit zálohu ${deposit} a\u00a0zbytek do ${DEPOSIT.untilText}.`,
            ]
          : []),
        "Pokud už místo na táboře máte, nic dalšího dělat nemusíte.",
      ],
      button: { label: "Vybrat termín", url: campUrl(p.city, utm("terminy")) },
    },
  };
}
