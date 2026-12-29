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
 * fakta o táborech z weeks.cz. Nezlomitelná mezera se píše jako `${NBSP}`.
 */

const NBSP = "\u00a0";

const utm = (content: string) =>
  `utm_source=ucebna&utm_medium=email&utm_campaign=novi-rodice&utm_content=${content}`;

export function firstLessonEmail(): EmailTemplate {
  return {
    subject: `Jak s${NBSP}dítětem začít první lekci`,
    content: {
      preheader: `Asi 20${NBSP}minut, nic se neinstaluje.`,
      heading: `Jak s${NBSP}dítětem začít první lekci`,
      paragraphs: [
        "Dobrý den,",
        `první lekce se jmenuje Rozsviť LEDku. Dítě v${NBSP}ní na obrazovce propojí Arduino, ` +
          `rezistor a${NBSP}LED a${NBSP}krátkým programem ji rozsvítí. Trvá asi 20${NBSP}minut.`,
        `Nejlíp se skládá na počítači nebo notebooku s${NBSP}myší, první lekce jde ale dodělat ` +
          `i${NBSP}na telefonu. Nic se neinstaluje a${NBSP}žádné součástky kupovat nemusíte.`,
        `Programovat umět nemusíte ani vy. Program se skládá z${NBSP}bloků a${NBSP}když se dítě ` +
          `zasekne, lekce mu poradí. Zkuste se ho na konci zeptat, proč v${NBSP}obvodu musí být rezistor.`,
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
    subject: `Z${NBSP}učebny ke skutečnému Arduinu`,
    content: {
      preheader: `Co si dítě odnese z${NBSP}lekcí a${NBSP}co se dělá na táboře.`,
      heading: `Z${NBSP}učebny ke skutečnému Arduinu`,
      image: {
        src: `${SITE.url}/email/obvod-s-led.jpg`,
        alt: `Skutečný obvod s${NBSP}červenou a${NBSP}zelenou LED na nepájivém poli`,
        width: 496,
        height: 310,
      },
      paragraphs: [
        "Dobrý den,",
        `první kurz v${NBSP}učebně má sedm lekcí. Dítě v${NBSP}nich postaví třeba semafor, bzučák na tlačítko ` +
          `a${NBSP}noční světlo, které se rozsvítí samo, když se setmí. Druhý kurz má pět lekcí ` +
          `a${NBSP}končí chytrou lampičkou.`,
        `Dítě se naučí zapojit obvod a${NBSP}napsat program, který čte tlačítko nebo senzor. ` +
          `Co už má hotové a${NBSP}co umí, uvidíte po přihlášení ve svém účtu.`,
        `Na letním táboře Weeks má Arduino opravdu v${NBSP}ruce. Na táboře 3D tisku a${NBSP}elektroniky ` +
          `děti první tři dny modelují a${NBSP}tisknou vlastní návrhy, ve čtvrtek a${NBSP}v${NBSP}pátek ` +
          `zapojují a${NBSP}programují. Výtisky si odvezou domů a${NBSP}na konci týdne je malá výstava pro rodiče.`,
        `Tábor je i${NBSP}pro úplné začátečníky. Kdo už něco umí, dostane náročnější zadání.`,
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
  const heading = `Letní tábory 2027 ${locative.replace(/^v /, `v${NBSP}`)}`;
  const prices = [...new Set(p.terms.map((t) => t.priceKc))].sort((a, b) => a - b);
  /* Různé ceny se píšou „od“; dnes je jedna. */
  const price = `${prices.length > 1 ? "od " : ""}${formatKc(prices[0]!)}`;

  return {
    subject: `${heading}: termíny a${NBSP}cena`,
    content: {
      preheader: `Týden za ${price}, oběd i${NBSP}materiál v${NBSP}ceně.`,
      heading,
      paragraphs: [
        "Dobrý den,",
        `posíláme termíny, na které teď přijímáme přihlášky. Tábory jsou příměstské, ` +
          `od pondělí do pátku od 8:30 do 16:30, pro děti od 9 do 15${NBSP}let.`,
      ],
      rows: p.terms.map((t) => ({ label: t.dates, title: t.name, detail: t.place })),
      closing: [
        `Týden stojí ${price}. V${NBSP}ceně je program s${NBSP}lektory, oběd, pitný režim ` +
          `a${NBSP}materiál. Svačiny si děti nosí vlastní.`,
        ...(depositAvailable(p.now)
          ? [
              `Místo celé částky můžete nejdřív zaplatit zálohu ${formatKc(DEPOSIT.amountKc)} ` +
                `a${NBSP}zbytek do ${DEPOSIT.untilText}.`,
            ]
          : []),
        `Pokud už místo na táboře máte, nic dalšího dělat nemusíte.`,
      ],
      button: { label: "Vybrat termín", url: campUrl(p.city, utm("terminy")) },
    },
  };
}
