-- FastSerial database, part 1: doctors and their reviews.
-- Creates the tables (like spreadsheet tabs) the app reads doctors and reviews from.
-- Anyone can READ these tables (the website shows them to everyone),
-- but nobody can add, change or delete rows from the website. Only we can, from the Supabase tools.
-- Bookings come later (step 2) in their own file.

-- The types of doctors the app knows. The AI search (step 3) picks one of these.
create table public.doctor_types (
  id text primary key,            -- 'heart', 'skin', 'kidney'
  sort_order int not null
);

-- The "What brings you in?" reasons. Each doctor type has its own list.
-- The words shown on screen live in the website's words file (frontend/src/data/words.ts).
create table public.care_reasons (
  id text primary key,            -- e.g. 'bp' (High blood pressure), 'acne', 'dialysis'
  doctor_type text not null references public.doctor_types (id),
  sort_order int not null
);

-- One row per doctor.
create table public.doctors (
  id text primary key,            -- e.g. 'nusrat-jahan' (also used in the web address)
  doctor_type text not null references public.doctor_types (id),
  name text not null,
  gender text not null check (gender in ('female', 'male')),
  degrees text not null,
  specialty text not null,        -- the title shown on screen, e.g. 'Interventional cardiologist'
  rating numeric(2, 1) not null check (rating between 0 and 5),
  review_count int not null check (review_count >= 0),
  star_counts int[] not null check (cardinality(star_counts) = 5),  -- how many 5, 4, 3, 2 and 1-star reviews (for the star bars)
  insights jsonb not null default '[]',  -- "AI Insight" points: [{ "good": true, "text": "..." }]. Written by hand for now.
  fee int not null check (fee >= 0),     -- in Taka
  distance_km numeric(4, 1) not null,    -- from the patient's sample location in Mohakhali
  area text not null,             -- short area name shown on the card
  address text not null,          -- full address shown in the pop-up
  notes text not null,
  badge text check (badge in ('topRated', 'rising')),
  chamber_start int not null check (chamber_start between 0 and 23),  -- 24-hour clock: 17 = 5 PM
  chamber_end int not null check (chamber_end between 1 and 24),
  off_days int[] not null default '{}',  -- weekdays the chamber is closed: 0 = Sunday ... 5 = Friday
  serials_left int[] not null,           -- SAMPLE numbers: free serials for today, tomorrow... (14 days). Real bookings replace this in step 2.
  created_at timestamptz not null default now()
);

create index doctors_doctor_type_idx on public.doctors (doctor_type);

-- One row per patient review.
create table public.reviews (
  id text primary key,            -- e.g. 'nusrat-jahan-1'
  doctor_id text not null references public.doctors (id) on delete cascade,
  date date not null,
  stars int not null check (stars between 1 and 5),
  reason text references public.care_reasons (id),  -- the problem the patient came with, or empty if not mentioned
  author text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create index reviews_doctor_id_idx on public.reviews (doctor_id);

-- Safety rules: switch on row-level security, then allow reading only.
alter table public.doctor_types enable row level security;
alter table public.care_reasons enable row level security;
alter table public.doctors enable row level security;
alter table public.reviews enable row level security;

create policy "Anyone can read doctor types" on public.doctor_types for select to anon, authenticated using (true);
create policy "Anyone can read care reasons" on public.care_reasons for select to anon, authenticated using (true);
create policy "Anyone can read doctors" on public.doctors for select to anon, authenticated using (true);
create policy "Anyone can read reviews" on public.reviews for select to anon, authenticated using (true);

-- Belt and braces: the website's public key may only read these tables, never write.
revoke all on public.doctor_types, public.care_reasons, public.doctors, public.reviews from anon, authenticated;
grant select on public.doctor_types, public.care_reasons, public.doctors, public.reviews to anon, authenticated;
