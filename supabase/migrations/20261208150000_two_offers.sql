-- Two ways to pre-book (Backend 3, 8 Dec, Part 2 step 6):
--   FastSerial Plus  = an Applink subscription started by the sign-in code (serial given when Applink confirms it),
--   pre-book only    = one Applink CaaS charge, no sign-in (serial shown on screen, no SMS),
--   member booking   = a Plus member's extra serials, one CaaS charge each, with SMS.
-- Everything here stays PRIVATE: only our Azure server (secret key) can read or change it.
-- The old ৳2 booking keeps working (offer 'basic') until the screens switch.

-- 1. Bookings: which offer, what was paid ahead, the discount, what's left at the chamber,
--    and the exact words the patient saw before paying (their agreement).
alter table public.bookings
  alter column patient_id drop not null,  -- pre-book only has no sign-in; Plus holds a spot before the sign-in
  add column offer text not null default 'basic'
    check (offer in ('basic', 'plus', 'prebook', 'member')),  -- basic = the old ৳2 booking
  add column phone text check (phone ~ '^01[0-9]{9}$'),         -- the typed number (for bookings without a patient yet)
  add column payer_address text,          -- the Applink address that was charged (hidden ID or tel:number); private
  add column paid_ahead numeric(8, 2) check (paid_ahead >= 0),  -- the whole Taka shown to the patient, e.g. 97 or 14
  add column discount numeric(8, 2) check (discount >= 0),      -- e.g. 100 or 50
  add column pay_at_chamber numeric(8, 2) check (pay_at_chamber >= 0),  -- fee - paid ahead - discount
  add column consent_text text,           -- shownText: the exact sentence on screen before paying (max 500 characters)
  add column consented_at timestamptz,
  add column booking_pass_hash text unique;  -- pre-book only: scrambled copy of the one-time pass for checking the booking
-- Plus bookings are paid through Applink's subscription, not a charge from us, so their amount is 0.
alter table public.bookings drop constraint bookings_amount_check;
alter table public.bookings add constraint bookings_amount_check check (amount >= 0);
-- Every booking belongs to a signed-in patient or at least a typed number.
alter table public.bookings add constraint bookings_who_check check (patient_id is not null or phone is not null);
create index bookings_phone_idx on public.bookings (phone);

-- 2. FastSerial Plus memberships.
--   starting = the sign-in code was right; waiting for Applink to confirm the subscription (REGISTERED)
--   active   = confirmed; member bookings allowed until ends_at, then FastSerial stops the subscription itself
--   ended    = stopped (end_reason: days_up = our automatic stop, left = "STOP serial" or Applink ended it)
--   failed   = the subscription never started (end_reason: subscription_failed)
create table public.plus_memberships (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id),
  subscriber_id text not null,        -- Applink's hidden ID for this subscription ("tel:" + ID); it changes on every re-join
  status text not null check (status in ('starting', 'active', 'ended', 'failed')),
  first_booking_id uuid references public.bookings (id),  -- the booking that started Plus (gets its serial on REGISTERED)
  days int not null check (days between 1 and 366),       -- how long it lasts (1 while testing, 30 at launch)
  consent_text text not null,         -- the exact sentence shown before the code was typed
  started_at timestamptz,
  ends_at timestamptz,
  ended_at timestamptz,
  end_reason text,
  created_at timestamptz not null default now()
);
create index plus_memberships_patient_idx on public.plus_memberships (patient_id);
create index plus_memberships_subscriber_idx on public.plus_memberships (subscriber_id);
create index plus_memberships_open_idx on public.plus_memberships (status) where status in ('starting', 'active');
alter table public.plus_memberships enable row level security;
revoke all on public.plus_memberships from anon, authenticated;
grant all on public.plus_memberships to service_role;

-- 3. Holding a spot for any offer: the same checks as hold_spot (day open, not full, locked so two people
--    can't take the last spot), but it saves the offer details in the same step.
--    Gives back the booking's id, or a problem word: unknown_doctor, day_out_of_range, day_closed, day_full.
create function public.hold_offer_spot(
  p_patient uuid, p_phone text, p_doctor text, p_day date, p_offer text, p_amount numeric,
  p_payment_id text, p_minutes int, p_paid_ahead numeric, p_discount numeric, p_pay_at_chamber numeric,
  p_consent text, p_pass_hash text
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
  insert into public.bookings (
    patient_id, phone, doctor_id, day, status, offer, amount, payment_id, hold_until,
    paid_ahead, discount, pay_at_chamber, consent_text, consented_at, booking_pass_hash
  ) values (
    p_patient, p_phone, p_doctor, p_day, 'waiting_for_code', p_offer, p_amount, p_payment_id,
    now() + make_interval(mins => p_minutes), p_paid_ahead, p_discount, p_pay_at_chamber,
    p_consent, case when p_consent is null then null else now() end, p_pass_hash
  )
  returning id into v_id;
  return query select v_id, null::text;
end
$$;

revoke execute on function public.hold_offer_spot(uuid, text, text, date, text, numeric, text, int, numeric, numeric, numeric, text, text)
  from public, anon, authenticated;
grant execute on function public.hold_offer_spot(uuid, text, text, date, text, numeric, text, int, numeric, numeric, numeric, text, text)
  to service_role;
