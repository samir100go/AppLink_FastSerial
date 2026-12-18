-- Cancel by SMS (Backend 3, 18 Dec; the user's choices: a short number per booking, until the chamber opens).
-- The patient texts "serial cancel 1" to 21213. Everything stays private to our Azure server, as before.

-- 1. Bookings: the number to cancel with (1, 2, 3 ... per patient, never used again, so an old SMS can't
--    cancel a newer booking), when it was cancelled, and the new status "cancelled".
alter table public.bookings
  add column cancel_number int check (cancel_number > 0),
  add column cancelled_at timestamptz;
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('waiting_for_code', 'waiting_for_payment', 'confirmed', 'failed', 'expired', 'cancelled'));
create unique index bookings_cancel_number_idx on public.bookings (patient_id, cancel_number);

-- A cancelled booking keeps its serial number for the record, but that serial may be given to someone else.
alter table public.bookings drop constraint bookings_doctor_id_day_serial_number_key;
create unique index bookings_serial_idx on public.bookings (doctor_id, day, serial_number) where status = 'confirmed';

-- Bookings that are already confirmed for today or later get their number too.
with numbered as (
  select id, row_number() over (partition by patient_id order by confirmed_at, id) as n
  from public.bookings
  where status = 'confirmed' and offer in ('plus', 'member') and patient_id is not null
    and day >= (now() at time zone 'Asia/Dhaka')::date
)
update public.bookings b set cancel_number = numbered.n from numbered where numbered.id = b.id;

-- 2. Confirming a paid booking, as before, with three changes: it gives the first FREE serial number (so a
--    cancelled one is used again), Plus and member bookings get their cancel number, and a payment message that
--    arrives twice can't bring a cancelled booking back.
create or replace function public.confirm_booking(p_payment_id text, p_paid numeric)
returns table (booking_id uuid, serial_number int, newly_confirmed boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  v_taken int;
  v_serial int;
  v_cancel int;
begin
  select * into v from public.bookings where payment_id = p_payment_id for update;
  if not found then return; end if;
  if v.status in ('confirmed', 'cancelled') then
    return query select v.id, v.serial_number, false;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext(v.doctor_id || '|' || v.day::text));
  v_taken := private.pretend_taken(v.doctor_id, v.day);
  select min(g.n) into v_serial
    from generate_series(v_taken + 1, v_taken + 1 + (
      select count(*)::int from public.bookings c
      where c.doctor_id = v.doctor_id and c.day = v.day and c.status = 'confirmed')) as g (n)
    where not exists (
      select 1 from public.bookings b
      where b.doctor_id = v.doctor_id and b.day = v.day and b.status = 'confirmed' and b.serial_number = g.n);
  if v.offer in ('plus', 'member') and v.patient_id is not null then
    perform pg_advisory_xact_lock(hashtext('cancel-number|' || v.patient_id::text));
    select coalesce(max(b.cancel_number), 0) + 1 into v_cancel from public.bookings b where b.patient_id = v.patient_id;
  end if;
  update public.bookings
     set status = 'confirmed', serial_number = v_serial, paid_amount = p_paid, confirmed_at = now(), failure = null,
         cancel_number = v_cancel
   where id = v.id;
  return query select v.id, v_serial, true;
end
$$;

-- 3. Cancelling. With a number: that booking of this patient. Without one: their only upcoming booking.
--    Gives back a word and the booking's details: cancelled, already (cancelled before), too_late (the chamber
--    has opened), not_found (no such number), none (nothing upcoming), which (more than one: ask for the number).
create function public.cancel_booking(p_patient uuid, p_number int)
returns table (result text, cancelled_serial int, doctor_name text, visit_day date)
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  v_name text;
  v_opens timestamptz;
  v_id uuid;
  v_count int;
begin
  if p_number is null then
    select count(*)::int, (array_agg(b.id))[1] into v_count, v_id
      from public.bookings b join public.doctors d on d.id = b.doctor_id
      where b.patient_id = p_patient and b.status = 'confirmed' and b.cancel_number is not null
        and (b.day + make_interval(hours => d.chamber_start)) at time zone 'Asia/Dhaka' > now();
    if v_count <> 1 then
      return query select case when v_count = 0 then 'none' else 'which' end, null::int, null::text, null::date;
      return;
    end if;
  else
    select b.id into v_id from public.bookings b where b.patient_id = p_patient and b.cancel_number = p_number;
  end if;
  select * into v from public.bookings b where b.id = v_id for update;
  if not found or v.status not in ('confirmed', 'cancelled') then
    return query select 'not_found'::text, null::int, null::text, null::date;
    return;
  end if;
  select d.name, (v.day + make_interval(hours => d.chamber_start)) at time zone 'Asia/Dhaka'
    into v_name, v_opens from public.doctors d where d.id = v.doctor_id;
  if v.status = 'cancelled' then
    return query select 'already'::text, v.serial_number, v_name, v.day;
    return;
  end if;
  if now() >= v_opens then
    return query select 'too_late'::text, v.serial_number, v_name, v.day;
    return;
  end if;
  update public.bookings set status = 'cancelled', cancelled_at = now() where id = v.id;
  return query select 'cancelled'::text, v.serial_number, v_name, v.day;
end
$$;
revoke execute on function public.cancel_booking(uuid, int) from public, anon, authenticated;
grant execute on function public.cancel_booking(uuid, int) to service_role;
