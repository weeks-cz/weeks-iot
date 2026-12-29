-- ── Kurz 3: Herna (rozestavěný) ─────────────────────────────────────────────
--
-- Jen data, žádná změna schématu. Obsah lekcí je v kódu
-- (src/features/lessons/content/kurz-3/), databáze drží osnovu: pořadí,
-- publikaci a id lekce pro cizí klíč postupu.
--
-- Zatím čtyři lekce ze šesti v osnově. Než tahle migrace poprvé poběží na
-- ostré databázi, smí se další řádky přidávat sem; potom už vlastní migrací.
--
-- Pořadí nasazení:
--   1. Kód s obsahem lekcí musí být na produkci DŘÍV než tahle migrace.
--      Řádek lekce bez obsahu v kódu je mrtvý odkaz.
--   2. Kurz se zakládá NEZVEŘEJNĚNÝ. Lekce jsou publikované, ale bez
--      zveřejněného kurzu se neotevřou (loadLesson i osnova kurzu ho
--      vyžadují). Název, cíl a délku lekce ale vrátí veřejné API, stejně
--      jako u kurzu 2: politika lessons_read se na kurz neptá.
--   3. Zveřejnění je samostatné rozhodnutí, až bude mít kurz finále
--      a certifikát a povedou na něj odkazy:
--        update public.courses set is_published = true where slug = 'iot-3';
--
-- Pořadí i slugy musí sedět s COURSE_3_LESSONS. Hlídá to
-- src/features/lessons/__tests__/seed.test.ts.

begin;

insert into public.courses (slug, title, summary, order_index, is_published)
values (
  'iot-3',
  'Elektronika a IoT 3: Herna',
  'Pokračování pro ty, kdo postavili chytrou lampičku. Hry, které postavíš a hned podáš kamarádovi. První je bzučák pro dva hráče.',
  30,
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
  ('bzucak-pro-dva', 'Bzučák pro dva', 'Naučíš se položit druhou otázku, když na první přijde „ne“.', 1, 'beginner-buzzer-button', 25),
  ('laser', 'Laser', 'Zjistíš, že číslo z opakování může být i výška tónu.', 2, 'beginner-buzzer-button', 20),
  ('starter-zavodu', 'Startér závodu', 'Naučíš se použít opakování jako počítadlo: přesně třikrát a dost.', 3, 'beginner-traffic-light', 25),
  ('tajna-zona', 'Tajná zóna', 'Naučíš se vložit podmínku do podmínky a hlídat, jestli je číslo mezi dvěma hranicemi.', 4, 'beginner-potentiometer', 25)
) as v(slug, title, summary, order_index, legacy_task_id, minutes)
where c.slug = 'iot-3'
on conflict (course_id, slug) do update
  set title             = excluded.title,
      summary           = excluded.summary,
      order_index       = excluded.order_index,
      legacy_task_id    = excluded.legacy_task_id,
      estimated_minutes = excluded.estimated_minutes,
      is_published      = excluded.is_published;

commit;
