import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Globe, Mail, MousePointer2, Phone, UserRound } from "lucide-react";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Surface";
import { COURSE_LESSONS } from "@/features/lessons/content";
import {
  FAQ,
  LESSON_NOTES,
  LESSON_PLAN,
  MATERIALS,
  TEACHER_CONTACT,
} from "@/features/teachers/content";
import { nbsp } from "@/features/teachers/typography";
import { SITE } from "@/lib/site";

/**
 * Stránka pro učitele informatiky, cíl odkazu z mailu školám.
 *
 * Učitel má za pár minut vědět, jak učebnu použít v nejbližší hodině, a mít
 * k tomu podklad. Texty žijí v `features/teachers/content.ts`.
 *
 * Lekce se berou z kódu, ne z databáze: stránka tak nepotřebuje dotaz a
 * shodu s osnovou už hlídá `lessons/__tests__/seed.test.ts`.
 *
 * UTM z mailu se do odkazů nepřidávají. Zachytí je `AttributionCapture`
 * ve veřejném layoutu a lekce je má z uložené relace.
 */

const URL = `${SITE.url}/pro-ucitele`;
const TITLE = "Arduino do hodiny informatiky";
const DESCRIPTION = nbsp(
  "Hotová hodina na 45 minut: plán, pracovní list a řešení. Učebna běží v prohlížeči, " +
    "bez instalace a bez součástek. První lekce bez registrace.",
);

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  /* Vlastní `openGraph` přepíše zděděný obrázek, proto je tu znovu. */
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, type: "website", images: ["/opengraph-image"] },
};

const LESSON_HREF = `/kurz/iot/${COURSE_LESSONS[0]!.slug}`;

const POTREBA = [
  {
    icon: Globe,
    title: "Prohlížeč a internet",
    body: "Nic se neinstaluje. Arduino ani součástky nepotřebujete, obvod děti zapojí na obrazovce.",
  },
  {
    icon: MousePointer2,
    title: "Nejlépe počítač s myší",
    body: "Do dvojice stačí jeden. Lekci jde projít i společně na projektoru.",
  },
  {
    icon: UserRound,
    title: "Na první lekci žádný účet",
    body: "Na celý kurz zakládá účet rodič, takže dětem stačí poslat odkaz domů.",
  },
] as const;

/** Od které do které minuty část hodiny trvá. */
const PLAN = LESSON_PLAN.map((part, i) => {
  const from = LESSON_PLAN.slice(0, i).reduce((sum, p) => sum + p.minutes, 0);
  return { ...part, range: `${from}–${from + part.minutes}` };
});

export default function ProUcitelePage() {
  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="blueprint-grid-dark relative overflow-hidden border-b border-ink bg-ink text-paper">
        <div className="section-container relative grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent-400">
              Pro učitele informatiky
            </p>
            <h1 className="mb-5 text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
              Hodina s{"\u00a0"}Arduinem, kterou můžete odučit hned
            </h1>
            <p className="mb-7 max-w-xl text-lg leading-relaxed text-paper/75 text-pretty">
              {nbsp(
                "Děti od 9 let zapojí v prohlížeči první obvod, poskládají k němu program a rozsvítí LED. " +
                  "Zdarma, bez instalace a bez registrace. Připravili jsme k tomu plán na 45 minut a pracovní list.",
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={LESSON_HREF} size="lg" onDark>
                Otevřít první lekci
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </ButtonLink>
              <a
                href={MATERIALS[0].href}
                className={buttonClasses({ variant: "outline", size: "lg", onDark: true })}
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                Plán hodiny (PDF)
              </a>
            </div>
          </div>

          <figure className="lg:col-span-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/materialy/lekce-1-led-sviti.webp"
              width={1600}
              height={954}
              alt="Konec první lekce: program ze dvou bloků a svítící LED na desce"
              className="block h-auto w-full rounded-md border border-paper/20 bg-paper"
            />
            <figcaption className="mt-2 font-mono text-xs text-paper/60">
              Tak vypadá hotová první lekce.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ── Hodina a podklady ────────────────────────────────────────── */}
      <section className="bg-paper">
        <div className="section-container grid gap-12 py-14 sm:py-20 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="heading-2 mb-3 text-balance">Jak odučit jednu hodinu</h2>
            <p className="mb-8 max-w-prose leading-relaxed text-ink-500">
              {nbsp(
                "Časy jsou náš odhad pro třídu, která s Arduinem začíná. Podrobnosti ke každé části jsou v plánu hodiny.",
              )}
            </p>
            <ol className="divide-y divide-ink/10 border-y border-ink/15">
              {PLAN.map((part) => (
                <li key={part.title} className="grid grid-cols-[5.5rem_1fr] gap-x-3 py-4">
                  <p className="whitespace-nowrap pt-0.5 font-mono text-sm tabular-nums text-ink-500">
                    {part.range}
                    {"\u00a0"}min
                  </p>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{part.title}</h3>
                    <p className="mt-0.5 leading-relaxed text-ink-500">{nbsp(part.body)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-md border border-ink bg-white p-5 shadow-hard sm:p-6">
              <h2 className="heading-3 mb-1">Podklady k tisku</h2>
              <p className="mb-3 text-ink-500">PDF pro vás a vaši třídu.</p>
              <ul className="divide-y divide-ink/10">
                {MATERIALS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="group flex min-h-11 items-start gap-3 rounded-sm py-3"
                    >
                      <Download className="mt-1 h-5 w-5 shrink-0 text-accent-600" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 group-hover:decoration-ink">
                          {item.title}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-ink-500">
                          {nbsp(item.body)}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── Co je potřeba ────────────────────────────────────────────── */}
      <section className="border-y border-ink/15 bg-paper-soft">
        <div className="section-container py-14 sm:py-20">
          <h2 className="heading-2 mb-8 text-balance">Co budete potřebovat</h2>
          <ul className="grid gap-8 md:grid-cols-3">
            {POTREBA.map((item) => (
              <li key={item.title}>
                <item.icon className="mb-3 h-7 w-7 text-accent-600" aria-hidden="true" />
                <h3 className="mb-1 font-display text-lg font-semibold text-ink">{item.title}</h3>
                <p className="leading-relaxed text-ink-500">{nbsp(item.body)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Kurz po lekcích ──────────────────────────────────────────── */}
      <section className="bg-paper">
        <div className="section-container grid gap-8 py-14 sm:py-20 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="heading-2 mb-4 text-balance">Co kurz učí</h2>
            <p className="leading-relaxed text-ink-500">
              {nbsp(
                `Kurz Elektronika a IoT má ${COURSE_LESSONS.length} lekcí po 20–30 minutách. V každé děti zapojí obvod a naprogramují ho, z bloků nebo v kódu. Kurz končí nočním světlem, které se samo rozsvítí, když se setmí.`,
              )}
            </p>
            <p className="mt-4 leading-relaxed text-ink-500">
              {nbsp(
                "Na jedné základní škole učebnu dětem doporučil učitel: přibylo 11 účtů a 5 dětí prošlo celý kurz.",
              )}
            </p>
          </div>
          <ol className="divide-y divide-ink/10 rounded-md border border-ink bg-white lg:col-span-8">
            {COURSE_LESSONS.map((lesson) => (
              <li key={lesson.slug} className="flex gap-4 p-4 sm:p-5">
                <span className="w-6 shrink-0 font-mono text-lg font-semibold tabular-nums text-ink-500">
                  {lesson.order}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg font-semibold text-ink">{lesson.title}</h3>
                  <p className="leading-relaxed text-ink-500">
                    {nbsp(LESSON_NOTES[lesson.slug] ?? "")}
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap pt-1 font-mono text-xs text-ink-500">
                  {lesson.minutes}
                  {"\u00a0"}min
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Otázky ───────────────────────────────────────────────────── */}
      <section className="border-y border-ink/15 bg-paper-soft">
        <div className="section-container py-14 sm:py-20">
          <h2 className="heading-2 mb-8 text-balance">Časté otázky</h2>
          <div className="max-w-3xl divide-y divide-ink/15 border-y border-ink/15">
            {FAQ.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3 font-display text-lg font-semibold text-ink">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="font-mono text-2xl leading-none text-accent-600 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-prose pb-5 leading-relaxed text-ink-500">{nbsp(item.a)}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-ink-500">
            Podrobně o údajích:{" "}
            <Link href="/ochrana-udaju" className="font-semibold text-ink underline underline-offset-4">
              Ochrana údajů
            </Link>
          </p>
        </div>
      </section>

      {/* ── Kontakt ──────────────────────────────────────────────────── */}
      <section className="bg-paper">
        <div className="section-container py-14 sm:py-20">
          <MonoLabel className="mb-3">Kontakt</MonoLabel>
          <h2 className="heading-2 mb-3 text-balance">Něco v hodině drhlo? Napište mi</h2>
          <p className="mb-6 max-w-prose leading-relaxed text-ink-500">
            {nbsp(
              "Jmenuji se Lukáš Kubík a učebnu jsem vyvinul. S kolegy z Weeks pořádáme příměstské IT tábory pro děti. Budu rád za zpětnou vazbu, i kdyby to bylo „tohle by v hodině nefungovalo“.",
            )}
          </p>
          <div className="flex flex-col items-start gap-x-8 gap-y-1 sm:flex-row">
            <a
              href={`mailto:${TEACHER_CONTACT.email}`}
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink underline underline-offset-4"
            >
              <Mail className="h-5 w-5 text-accent-600" aria-hidden="true" />
              {TEACHER_CONTACT.email}
            </a>
            <a
              href={TEACHER_CONTACT.phoneHref}
              className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap font-semibold text-ink underline underline-offset-4"
            >
              <Phone className="h-5 w-5 text-accent-600" aria-hidden="true" />
              {nbsp(TEACHER_CONTACT.phone)}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
