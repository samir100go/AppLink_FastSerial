-- Bookings (backend step 2): patients, their sign-in passes, bookings, a daily limit per doctor,
-- and the public "serials left per day" list the day boxes read.
-- Patients and bookings are PRIVATE: only our Azure server (with the secret key) can read or change them.
-- The website only ever sees numbers, through public.serials_left_by_day.

-- Each doctor sees at most this many patients a day.
alter table public.doctors
  add column daily_limit int not null default 20 check (daily_limit between 1 and 200);

-- A private area for helpers. The website can't call anything here directly.
create schema if not exists private;

-- Patients who signed in with their Banglalink number.
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^01[0-9]{9}$'),  -- as typed, e.g. 01912345678
  subscriber_id text not null,     -- Applink's ID for them (may be a hidden version of the number); used for payments and SMS
  consent_text text not null,      -- the exact words shown before they agreed (Applink requires this record)
  consent_channel text not null default 'web sign-in code',
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Sign-in passes: a phone that signed in keeps a pass. We keep only a scrambled copy (hash) of it.
create table public.sign_in_passes (
  pass_hash text primary key,
  patient_id uuid not null references public.patients (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index sign_in_passes_patient_idx on public.sign_in_passes (patient_id);

-- Bookings: one row per "Pay ৳2" tap.
--   waiting_for_code    = payment started, Applink texted a payment code; the spot is held until hold_until
--   waiting_for_payment = payment code accepted, waiting for Applink's payment result (the spot stays held)
--   confirmed           = Applink says the money arrived; the booking has its serial number
--   failed / expired    = didn't go through (see failure); the spot is free again
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id),
  doctor_id text not null references public.doctors (id),
  day date not null,
  status text not null check (status in ('waiting_for_code', 'waiting_for_payment', 'confirmed', 'failed', 'expired')),
  amount numeric(6, 2) not null check (amount > 0),  -- what we asked Applink to charge, in Taka
  payment_id text not null unique,  -- our ID for the payment (Applink's externalTrxId), saved BEFORE the payment starts
  payment_reference text,           -- Applink's requestCorrelator (private; needed to check the payment code)
  hold_until timestamptz not null,  -- the spot is kept for this patient until then
  paid_amount numeric(6, 2),        -- what Applink says was actually paid
  serial_number int check (serial_number > 0),
  failure text,                     -- why it didn't go through, e.g. not_enough_balance
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique (doctor_id, day, serial_number)
);
create index bookings_doctor_day_idx on public.bookings (doctor_id, day);
create index bookings_patient_idx on public.bookings (patient_id);

-- Nobody can read or change these three tables with the website's public key.
alter table public.patients enable row level security;
alter table public.sign_in_passes enable row level security;
alter table public.bookings enable row level security;
revoke all on public.patients, public.sign_in_passes, public.bookings from anon, authenticated;

-- Pretend bookings for a doctor on a day (the user's choice, 27 Nov): the daily limit minus the old
-- sample "serials left" number. The 14 sample numbers repeat every 14 days, counted from 27 Nov 2026,
-- so on 27 Nov every day box shows exactly what it showed before.
create function private.pretend_taken(p_doctor text, p_day date) returns int
language sql stable security definer set search_path = ''
as $$
  select greatest(0, d.daily_limit - coalesce(d.serials_left[1 + ((p_day - date '2026-11-27') % 14 + 14) % 14], 0))
  from public.doctors d
  where d.id = p_doctor
$$;

-- How many serials are taken for a doctor on a day: pretend bookings + confirmed bookings
-- + spots held right now for patients who are paying.
create function private.serials_taken(p_doctor text, p_day date) returns int
language sql stable security definer set search_path = ''
as $$
  select private.pretend_taken(p_doctor, p_day) + (
    select count(*)::int
    from public.bookings b
    where b.doctor_id = p_doctor
      and b.day = p_day
      and (b.status in ('confirmed', 'waiting_for_payment')
           or (b.status = 'waiting_for_code' and b.hold_until > now()))
  )
$$;

-- Serials left per doctor per day, from yesterday to 15 days ahead (Bangladesh dates).
-- PUBLIC: the website reads it with the public key. Only numbers, no names or phone numbers.
-- Closed days show 0 (the screens also know closed days from the doctor's off_days).
create view public.serials_left_by_day with (security_invoker = true) as
select
  d.id as doctor_id,
  g.day::date as day,
  case
    when extract(dow from g.day)::int = any (d.off_days) then 0
    else greatest(0, d.daily_limit - private.serials_taken(d.id, g.day::date))
  end as serials_left
from public.doctors d
cross join generate_series(
  (now() at time zone 'Asia/Dhaka')::date - 1,
  (now() at time zone 'Asia/Dhaka')::date + 15,
  interval '1 day'
) as g (day);

-- Holds a spot for a patient while they pay: checks the day is open and not full, then saves the booking
-- as waiting_for_code. It locks that doctor's day first, so two patients can't take the last spot.
-- Gives back the booking's id, or a problem word: unknown_doctor, day_out_of_range, day_closed, day_full.
create function public.hold_spot(
  p_patient uuid, p_doctor text, p_day date, p_amount numeric, p_payment_id text, p_minutes int
) returns table (booking_id uuid, problem text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_doctor public.doctors;
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_id uuid;
begin
  select * into v_doctor from public.doctors where id = p_doctor;
  if not found then
    return query select null::uuid, 'unknown_doctor'::text;
    return;
  end if;
  if p_day < v_today or p_day > v_today + 14 then
    return query select null::uuid, 'day_out_of_range'::text;
    return;
  end if;
  if extract(dow from p_day)::int = any (v_doctor.off_days) then
    return query select null::uuid, 'day_closed'::text;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext(p_doctor || '|' || p_day::text));
  if private.serials_taken(p_doctor, p_day) >= v_doctor.daily_limit then
    return query select null::uuid, 'day_full'::text;
    return;
  end if;
  insert into public.bookings (patient_id, doctor_id, day, status, amount, payment_id, hold_until)
  values (p_patient, p_doctor, p_day, 'waiting_for_code', p_amount, p_payment_id, now() + make_interval(mins => p_minutes))
  returning id into v_id;
  return query select v_id, null::text;
end
$$;

-- Keeps a patient's spot when they're about to type the payment code. If their hold ran out,
-- it holds the spot again, but only if the day isn't full by now. Call it BEFORE checking the code,
-- so no money moves for a spot that's gone. Gives back null (fine) or a problem word:
-- not_found, not_waiting, day_full.
create function public.renew_hold(p_booking uuid, p_minutes int) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  v_limit int;
begin
  select * into v from public.bookings where id = p_booking for update;
  if not found then return 'not_found'; end if;
  if v.status <> 'waiting_for_code' then return 'not_waiting'; end if;
  if v.hold_until > now() then return null; end if;
  perform pg_advisory_xact_lock(hashtext(v.doctor_id || '|' || v.day::text));
  select daily_limit into v_limit from public.doctors where id = v.doctor_id;
  if private.serials_taken(v.doctor_id, v.day) >= v_limit then return 'day_full'; end if;
  update public.bookings set hold_until = now() + make_interval(mins => p_minutes) where id = p_booking;
  return null;
end
$$;

-- Confirms a paid booking and gives it the next serial number for that doctor and day
-- (after the pretend bookings and the confirmed ones). Called when Applink's payment result says
-- the money arrived. Safe to call twice for the same payment: it just gives back the same number.
-- If money arrived for a booking that had already been marked failed or expired, it is still
-- confirmed, because the patient paid.
create function public.confirm_booking(p_payment_id text, p_paid numeric)
returns table (booking_id uuid, serial_number int, newly_confirmed boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  v_serial int;
begin
  select * into v from public.bookings where payment_id = p_payment_id for update;
  if not found then return; end if;
  if v.status = 'confirmed' then
    return query select v.id, v.serial_number, false;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext(v.doctor_id || '|' || v.day::text));
  select greatest(private.pretend_taken(v.doctor_id, v.day), coalesce(max(b.serial_number), 0)) + 1
    into v_serial
    from public.bookings b
    where b.doctor_id = v.doctor_id and b.day = v.day and b.status = 'confirmed';
  update public.bookings
     set status = 'confirmed', serial_number = v_serial, paid_amount = p_paid, confirmed_at = now(), failure = null
   where id = v.id;
  return query select v.id, v_serial, true;
end
$$;

-- Who may use what:
-- the website (anon) may read the serials-left list, which needs the two counting helpers;
-- only our server (service_role) may hold spots and confirm bookings.
grant usage on schema private to anon, authenticated, service_role;
revoke execute on function private.pretend_taken(text, date), private.serials_taken(text, date) from public;
grant execute on function private.pretend_taken(text, date), private.serials_taken(text, date) to anon, authenticated, service_role;
grant select on public.serials_left_by_day to anon, authenticated, service_role;
revoke execute on function public.hold_spot(uuid, text, date, numeric, text, int) from public, anon, authenticated;
revoke execute on function public.renew_hold(uuid, int) from public, anon, authenticated;
revoke execute on function public.confirm_booking(text, numeric) from public, anon, authenticated;
grant execute on function public.hold_spot(uuid, text, date, numeric, text, int) to service_role;
grant execute on function public.renew_hold(uuid, int) to service_role;
grant execute on function public.confirm_booking(text, numeric) to service_role;
grant all on public.patients, public.sign_in_passes, public.bookings to service_role;
