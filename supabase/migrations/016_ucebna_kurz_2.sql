-- ── Kurz 2: pokračování kurzu Elektronika a IoT ─────────────────────────────
--
-- Jen data, žádná změna schématu. Obsah lekcí je v kódu
-- (src/features/lessons/content/kurz-2/), databáze drží osnovu: pořadí,
-- publikaci a id lekce pro cizí klíč postupu.
--
-- Proč samostatný kurz, a ne lekce 8 kurzu „iot“: certifikát i finále se
-- počítají ze všech publikovaných lekcí kurzu. Osmá lekce v kurzu 1 by tak
-- každému, kdo ho už dokončil, certifikát vzala, dokud by ji nedodělal.
--
-- Pořadí nasazení:
--   1. Kód s obsahem lekcí musí být na produkci DŘÍV než tahle migrace.
--      Řádek lekce bez obsahu v kódu je mrtvý odkaz.
--   2. Kurz se zakládá NEZVEŘEJNĚNÝ. Lekce je publikovaná, ale bez
--      zveřejněného kurzu se neotevře (loadLesson i osnova kurzu ho
--      vyžadují). Zveřejnění je samostatné rozhodnutí:
--        update public.courses set is_published = true where slug = 'iot-2';
--
-- Pořadí i slugy musí sedět s COURSE_2_LESSONS. Hlídá to
-- src/features/lessons/__tests__/seed.test.ts.

begin;

insert into public.courses (slug, title, summary, order_index, is_published)
values (
  'iot-2',
  'Elektronika a IoT 2',
  'Pokračování pro ty, kdo postavili noční světlo. Stmívač, ukazatel hladiny, theremin, alarm a chytrá lampička: pět lekcí, ve kterých senzory řídí jas, světla i zvuk. Dohromady asi dvě hodiny.',
  20,
  false
)
on conflict (slug) do update
  set title       = excluded.title,
      summary     = excluded.summary,
      order_index = excluded.order_index;
-- is_published se při opakovaném puštění NEPŘEPISUJE: kdo kurz mezitím
-- zveřejnil, nemá ho migrace zase schovat.

insert into public.lessons
  (course_id, slug, title, summary, order_index, legacy_task_id, estimated_minutes, is_published)
select
  c.id, v.slug, v.title, v.summary, v.order_index, v.legacy_task_id, v.minutes, true
from public.courses c
cross join (values
  ('stmivac', 'Stmívač', 'Naučíš se přepočítat číslo z jednoho rozsahu do jiného – z otočení knoflíku uděláš jas LED.', 1, 'beginner-potentiometer', 25),
  ('ukazatel-hladiny', 'Ukazatel hladiny', 'Naučíš se rozhodovat podle víc hranic naráz – každá LED má svou.', 2, 'advanced-distance-bar', 25),
  ('theremin', 'Knoflíkový theremin', 'Zjistíš, že číslo ze senzoru může řídit cokoli – třeba výšku tónu.', 3, 'expert-arduino-piano', 20),
  ('alarm', 'Alarm na krabičku', 'Naučíš se, že podmínka může spustit celou posloupnost kroků s časováním.', 4, 'advanced-door-alarm', 25),
  ('chytra-lampicka', 'Chytrá lampička', 'Postavíš lampičku, která se rozsvítí ve tmě a jejíž jas si nastavíš knoflíkem.', 5, 'beginner-and-or', 30)
) as v(slug, title, summary, order_index, legacy_task_id, minutes)
where c.slug = 'iot-2'
on conflict (course_id, slug) do update
  set title             = excluded.title,
      summary           = excluded.summary,
      order_index       = excluded.order_index,
      legacy_task_id    = excluded.legacy_task_id,
      estimated_minutes = excluded.estimated_minutes,
      is_published      = excluded.is_published;

commit;
