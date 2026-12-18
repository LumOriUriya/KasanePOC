-- KASANE (Lumou sector demo: omakase sushi bar). Schema "kasane" in "LumOU DB".
-- Run once in the Supabase SQL editor. Safe to re-run.
-- After running: Project Settings > API > Exposed schemas: add "kasane".
--   menu: public read of available rows; only lumoriuriya@gmail.com writes (the admin).
--   reservations: anon may INSERT only (the booking / pickup form); only the admin reads, updates or deletes.

create schema if not exists kasane;

-- ---------- menu ----------
create table if not exists kasane.menu (
  slug        text primary key check (slug ~ '^[a-z0-9_-]{2,40}$'),
  sort        integer not null default 0,
  category    text not null check (category in ('maki', 'nigiri', 'omakase', 'ramen')),
  name        jsonb not null,                 -- {"en": "...", "he": "...", "ru": "...", "ar": "..."}
  note        jsonb not null default '{}'::jsonb,
  price       numeric(7,2) not null check (price >= 0),   -- ILS, VAT included
  allergens   text[] not null default '{}' check (allergens <@ array['fish', 'sesame', 'soy', 'gluten']::text[]),
  available   boolean not null default true,
  updated_at  timestamptz not null default now()
);
alter table kasane.menu enable row level security;

-- ---------- reservations (counter seats or a pickup order) ----------
create table if not exists kasane.reservations (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('counter', 'pickup')),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  date        date not null,
  seating     text check (seating is null or seating in ('19:00', '21:15')),
  seats       integer check (seats is null or seats between 1 and 4),
  seat        integer check (seat is null or seat between 1 and 8),
  items       jsonb check (items is null or (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30)),
  note        text check (note is null or char_length(note) <= 1000),
  consent     boolean not null check (consent),
  lang        text check (lang is null or lang in ('he', 'en', 'ru', 'ar')),
  status      text not null default 'new' check (status in ('new', 'confirmed', 'done', 'cancelled')),
  check ((kind = 'counter' and seating is not null and seats is not null and items is null)
      or (kind = 'pickup' and items is not null and seating is null and seats is null and seat is null))
);
alter table kasane.reservations enable row level security;

-- ---------- policies ----------
drop policy if exists "menu public read" on kasane.menu;
create policy "menu public read" on kasane.menu for select to anon, authenticated
  using (available or lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "menu admin write" on kasane.menu;
create policy "menu admin write" on kasane.menu for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com') with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "reservations anon insert" on kasane.reservations;
create policy "reservations anon insert" on kasane.reservations for insert to anon, authenticated with check (consent and status = 'new' and date between current_date - 1 and current_date + 120);
drop policy if exists "reservations admin read" on kasane.reservations;
create policy "reservations admin read" on kasane.reservations for select to authenticated using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "reservations admin update" on kasane.reservations;
create policy "reservations admin update" on kasane.reservations for update to authenticated using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com') with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "reservations admin delete" on kasane.reservations;
create policy "reservations admin delete" on kasane.reservations for delete to authenticated using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- grants (RLS above decides the rows) ----------
grant usage on schema kasane to anon, authenticated;
revoke all on kasane.menu, kasane.reservations from anon, authenticated;
grant select on kasane.menu to anon, authenticated;
grant insert, update, delete on kasane.menu to authenticated;
grant insert (kind, name, email, date, seating, seats, seat, items, note, consent, lang) on kasane.reservations to anon, authenticated;
grant select, update (status), delete on kasane.reservations to authenticated;

-- ---------- seed (same as data.js; only fills empty rows) ----------
insert into kasane.menu (slug, sort, category, price, name, note, allergens) values
  ('salmon-avocado', 1, 'maki', 46, '{"en": "Salmon and avocado", "he": "סלמון ואבוקדו", "ru": "Лосось и авокадо", "ar": "سلمون وأفوكادو"}', '{"en": "Eight pieces, cucumber, white sesame", "he": "שמונה חתיכות, מלפפון, שומשום לבן", "ru": "Восемь кусочков, огурец, белый кунжут", "ar": "ثماني قطع، خيار، سمسم أبيض"}', array['fish', 'sesame', 'soy']::text[]),
  ('spicy-tuna', 2, 'maki', 52, '{"en": "Spicy tuna", "he": "טונה חריפה", "ru": "Острый тунец", "ar": "تونة حارة"}', '{"en": "Chopped tuna, togarashi, spring onion", "he": "טונה קצוצה, טוגרשי, בצל ירוק", "ru": "Рубленый тунец, тогараси, зелёный лук", "ar": "تونة مفرومة، توغاراشي، بصل أخضر"}', array['fish', 'sesame', 'soy']::text[]),
  ('cucumber-shiso', 3, 'maki', 34, '{"en": "Cucumber and shiso", "he": "מלפפון ושיסו", "ru": "Огурец и шисо", "ar": "خيار وشيسو"}', '{"en": "Thin roll, plum paste, toasted sesame", "he": "רול דק, ממרח שזיפים, שומשום קלוי", "ru": "Тонкий ролл, сливовая паста, жареный кунжут", "ar": "لفافة رفيعة، معجون البرقوق، سمسم محمّص"}', array['sesame']::text[]),
  ('sake-nigiri', 4, 'nigiri', 28, '{"en": "Salmon nigiri", "he": "ניגירי סלמון", "ru": "Нигири с лососем", "ar": "نيغيري سلمون"}', '{"en": "Two pieces, brushed with nikiri", "he": "שתי חתיכות, מוברשות בניקירי", "ru": "Два кусочка, смазаны никири", "ar": "قطعتان، مدهونتان بالنيكيري"}', array['fish', 'soy']::text[]),
  ('akami-nigiri', 5, 'nigiri', 34, '{"en": "Lean tuna nigiri", "he": "ניגירי טונה רזה", "ru": "Нигири с постным тунцом", "ar": "نيغيري تونة قليلة الدهن"}', '{"en": "Two pieces, aged for three days", "he": "שתי חתיכות, מיושנות שלושה ימים", "ru": "Два кусочка, выдержка три дня", "ar": "قطعتان، معتّقتان ثلاثة أيام"}', array['fish', 'soy']::text[]),
  ('hotate-nigiri', 6, 'nigiri', 38, '{"en": "Scallop nigiri", "he": "ניגירי סקלופ", "ru": "Нигири с гребешком", "ar": "نيغيري إسكالوب"}', '{"en": "Two pieces, yuzu zest, sea salt", "he": "שתי חתיכות, גרידת יוזו, מלח ים", "ru": "Два кусочка, цедра юдзу, морская соль", "ar": "قطعتان، قشر اليوزو، ملح البحر"}', array['fish']::text[]),
  ('omakase-14', 7, 'omakase', 290, '{"en": "Omakase", "he": "אומקסה", "ru": "Омакасе", "ar": "أوماكاسي"}', '{"en": "14 pieces, chef''s choice", "he": "14 חתיכות, בחירת השף", "ru": "14 кусочков на выбор шефа", "ar": "14 قطعة من اختيار الشيف"}', array['fish', 'sesame', 'soy', 'gluten']::text[]),
  ('omakase-short', 8, 'omakase', 190, '{"en": "Short omakase", "he": "אומקסה קצרה", "ru": "Короткое омакасе", "ar": "أوماكاسي قصير"}', '{"en": "9 pieces and a hand roll", "he": "9 חתיכות ורול יד", "ru": "9 кусочков и ручной ролл", "ar": "9 قطع ولفافة يد"}', array['fish', 'sesame', 'soy', 'gluten']::text[]),
  ('omakase-veg', 9, 'omakase', 170, '{"en": "Vegetable omakase", "he": "אומקסה ירקות", "ru": "Овощное омакасе", "ar": "أوماكاسي خضار"}', '{"en": "10 pieces from the market", "he": "10 חתיכות מהשוק", "ru": "10 кусочков с рынка", "ar": "10 قطع من السوق"}', array['sesame', 'soy', 'gluten']::text[]),
  ('shoyu-ramen', 10, 'ramen', 62, '{"en": "Shoyu ramen", "he": "ראמן שויו", "ru": "Сёю рамен", "ar": "رامن شويو"}', '{"en": "Chicken broth, soy tare, soft egg", "he": "ציר עוף, טארה סויה, ביצה רכה", "ru": "Куриный бульон, соевый таре, яйцо всмятку", "ar": "مرق دجاج، صلصة صويا، بيضة نصف مسلوقة"}', array['soy', 'gluten', 'sesame']::text[]),
  ('miso-ramen', 11, 'ramen', 64, '{"en": "Miso ramen", "he": "ראמן מיסו", "ru": "Мисо рамен", "ar": "رامن ميسو"}', '{"en": "White miso, corn, butter, nori", "he": "מיסו לבן, תירס, חמאה, נורי", "ru": "Белый мисо, кукуруза, масло, нори", "ar": "ميسو أبيض، ذرة، زبدة، نوري"}', array['soy', 'gluten', 'sesame']::text[]),
  ('yuzu-shio-ramen', 12, 'ramen', 66, '{"en": "Yuzu shio ramen", "he": "ראמן יוזו שיו", "ru": "Юдзу сио рамен", "ar": "رامن يوزو شيو"}', '{"en": "Clear broth, sea salt, yuzu peel", "he": "ציר צלול, מלח ים, קליפת יוזו", "ru": "Прозрачный бульон, морская соль, цедра юдзу", "ar": "مرق صافٍ، ملح البحر، قشر اليوزو"}', array['fish', 'gluten']::text[])
on conflict (slug) do nothing;
