import type { Lesson } from "../types";
import { lesson1 } from "./01-rozsvit-ledku";
import { lesson2 } from "./02-blikani";
import { lesson3 } from "./03-tlacitko";
import { lesson4 } from "./04-semafor";
import { lesson5 } from "./05-plynuly-jas";
import { lesson6 } from "./06-zvuk";
import { lesson7 } from "./07-nocni-svetlo";
import { stmivac } from "./kurz-2/01-stmivac";
import { ukazatelHladiny } from "./kurz-2/02-ukazatel-hladiny";
import { theremin } from "./kurz-2/03-theremin";
import { alarm } from "./kurz-2/04-alarm";
import { chytraLampicka } from "./kurz-2/05-chytra-lampicka";
import { bzucakProDva } from "./kurz-3/01-bzucak-pro-dva";
import { laser } from "./kurz-3/02-laser";
import { starterZavodu } from "./kurz-3/03-starter-zavodu";
import { tajnaZona } from "./kurz-3/04-tajna-zona";

/**
 * Kurz 1 — Elektronika a IoT.
 *
 * Sedm lekcí, každá jedna nová myšlenka. Pořadí není podle obtížnosti
 * součástek, ale podle toho, na čem staví další:
 *
 *   1. výstup      — program něco ovládá
 *   2. čas         — loop se opakuje, delay je pauza
 *   3. vstup       — program se ptá a rozhoduje
 *   4. pořadí      — na posloupnosti kroků záleží
 *   5. rozsah      — mezi zapnuto a vypnuto je 256 stupňů, a smyčka je projede
 *   6. jiný smysl  — výstup, který je slyšet
 *   7. projekt     — všechno dohromady, a jde to ukázat
 *
 * Noční světlo je poslední schválně. Původní osnova končila logickými
 * operátory „A / NEBO" — správně nejtěžší, ale nedá se tím chlubit.
 * Závěrečný projekt má být věc, kterou dítě přinese ukázat: zakryješ
 * senzor rukou a ono se rozsvítí.
 */
export const COURSE_LESSONS: Lesson[] = [
  lesson1,
  lesson2,
  lesson3,
  lesson4,
  lesson5,
  lesson6,
  lesson7,
];

/**
 * Kurz 2 – pokračování pro ty, kdo dokončili noční světlo.
 *
 * Samostatný kurz, ne lekce 8 kurzu 1. Certifikát i finále kurzu se počítají
 * ze VŠECH publikovaných lekcí (`earnedCertificate`, `isCourseDone`), takže
 * osmá lekce v kurzu 1 by každému, kdo ho už dokončil, certifikát vzala,
 * dokud by ji nedodělal. Kurz 1 navíc končí projektem, který jde ukázat –
 * za něj nemá nic přibývat.
 *
 * Každá lekce staví na jedné nové myšlence, jako v kurzu 1:
 *
 *   1. přepočet     – číslo ze vstupu se stane hodnotou výstupu (map)
 *   2. víc hranic   – tři nezávislé otázky, sloupec ze tří LED
 *   3. parametr     – hodnota senzoru řídí výšku tónu
 *   4. posloupnost  – podmínka spouští blikání a pípání s časováním
 *   5. projekt      – dva vstupy naráz, napájení přes lištu +
 *
 * Chytrá lampička je finále ze stejného důvodu jako noční světlo v kurzu 1:
 * jde předvést. Její název nese certifikát kurzu (`CERTIFICATES`).
 */
export const COURSE_2_SLUG = "iot-2";
export const COURSE_2_LESSONS: Lesson[] = [
  stmivac,
  ukazatelHladiny,
  theremin,
  alarm,
  chytraLampicka,
];

/**
 * Kurz 3 – Herna. ROZESTAVĚNÝ a skrytý.
 *
 * Zatím čtyři lekce, každá zase jedna nová myšlenka:
 *
 *   1. druhá otázka  – když přijde „ne“, zeptej se dál (jinak když)
 *   2. zvuk z čísla  – hodnota z opakování jako výška tónu
 *   3. počítadlo     – opakování přesně třikrát
 *   4. rozmezí       – podmínka v podmínce hlídá od–do
 *
 * Kurz nemá závěrečný projekt ani certifikát
 * (`CERTIFICATES`), v databázi se zakládá nezveřejněný (migrace 017) a
 * žádná obrazovka na něj neodkazuje: lobby, finále, sbírka ani mapa webu
 * ho neznají (`skryty-kurz.test.ts`). Lekce 5 a 6 jsou jen v osnově.
 *
 * Než se zveřejní: dodat finále a certifikát, zapojit ho za kurz 2
 * (`FOLLOW_UP_COURSE`, lobby, sitemap) a teprve pak přepnout v databázi.
 */
export const COURSE_3_SLUG = "iot-3";
export const COURSE_3_LESSONS: Lesson[] = [bzucakProDva, laser, starterZavodu, tajnaZona];

/** Obsah všech kurzů podle slugu kurzu v databázi. */
export const COURSES: Readonly<Record<string, Lesson[]>> = {
  iot: COURSE_LESSONS,
  [COURSE_2_SLUG]: COURSE_2_LESSONS,
  [COURSE_3_SLUG]: COURSE_3_LESSONS,
};

/**
 * Všechny lekce napříč kurzy.
 *
 * Slug lekce je jedinečný napříč VŠEMI kurzy (hlídá test), takže
 * `lessonBySlug` nepotřebuje vědět, ve kterém kurzu je – stejně jako
 * dřív, kdy byl kurz jediný.
 */
export const ALL_LESSONS: Lesson[] = Object.values(COURSES).flat();

export function lessonBySlug(slug: string): Lesson | null {
  return ALL_LESSONS.find((l) => l.slug === slug) ?? null;
}

/** Lekce kurzu 1 podle pořadí. Pořadí je jedinečné jen uvnitř kurzu. */
export function lessonByOrder(order: number): Lesson | null {
  return COURSE_LESSONS.find((l) => l.order === order) ?? null;
}

export {
  lesson1,
  lesson2,
  lesson3,
  lesson4,
  lesson5,
  lesson6,
  lesson7,
  stmivac,
  ukazatelHladiny,
  theremin,
  alarm,
  chytraLampicka,
  bzucakProDva,
  laser,
  starterZavodu,
  tajnaZona,
};
