-- Waitlist (Backend 3, 18 Dec; the user's idea): when someone cancels, Plus patients of the same doctor with a
-- later serial are offered the free one by SMS, and "serial switch 1" moves their booking to it.

-- 1. The serial a booking was last offered. A newer offer replaces an older one; empty = nothing offered.
alter table public.bookings
  add column switch_day date,
  add column switch_serial int check (switch_serial > 0),
  add column switch_offered_at timestamptz;

-- 2. Switching. With a number: that booking of this patient (the same number they cancel with). Without one:
--    their only booking with an offer. First come, first served: the doctor's day is locked while it checks.
--    Gives back a word and the details for the reply: switched, taken (someone was faster), too_late (the chamber
--    has opened), no_offer, not_found (no such number), which (more than one offer: ask for the number).
create function public.switch_booking(p_patient uuid, p_number int)
returns table (result text, new_serial int, new_day date, kept_serial int, kept_day date,
               doc_name text, opens_hour int, closes_hour int, doc_limit int)
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  d public.doctors;
  v_id uuid;
  v_count int;
  v_word text;
begin
  if p_number is null then
    select count(*)::int, (array_agg(b.id))[1] into v_count, v_id from public.bookings b
      where b.patient_id = p_patient and b.status = 'confirmed' and b.switch_serial is not null;
    if v_count <> 1 then
      return query select case when v_count = 0 then 'no_offer' else 'which' end, null::int, null::date, null::int,
                          null::date, null::text, null::int, null::int, null::int;
      return;
    end if;
  else
    select b.id into v_id from public.bookings b where b.patient_id = p_patient and b.cancel_number = p_number;
  end if;
  select * into v from public.bookings b where b.id = v_id for update;
  if not found or v.status <> 'confirmed' then
    return query select 'not_found'::text, null::int, null::date, null::int, null::date, null::text, null::int, null::int, null::int;
    return;
  end if;
  select * into d from public.doctors x where x.id = v.doctor_id;
  if v.switch_serial is null then
    v_word := 'no_offer';
  elsif now() >= (v.switch_day + make_interval(hours => d.chamber_start)) at time zone 'Asia/Dhaka' then
    v_word := 'too_late';
  else
    perform pg_advisory_xact_lock(hashtext(v.doctor_id || '|' || v.switch_day::text));
    if exists (select 1 from public.bookings b where b.doctor_id = v.doctor_id and b.day = v.switch_day
                 and b.status = 'confirmed' and b.serial_number = v.switch_serial)
       or (v.switch_day <> v.day and private.serials_taken(v.doctor_id, v.switch_day) >= d.daily_limit) then
      v_word := 'taken';
    else
      v_word := 'switched';
    end if;
  end if;
  if v_word = 'switched' then
    update public.bookings
       set day = v.switch_day, serial_number = v.switch_serial, switch_day = null, switch_serial = null,
           -- a new day needs its own reminder and review question
           reminder_sent_at = case when v.switch_day = v.day then v.reminder_sent_at end,
           review_asked_at = case when v.switch_day = v.day then v.review_asked_at end
     where id = v.id;
  elsif v_word <> 'no_offer' then
    update public.bookings set switch_day = null, switch_serial = null where id = v.id;
  end if;
  return query select v_word, v.switch_serial, v.switch_day, v.serial_number, v.day, d.name, d.chamber_start, d.chamber_end, d.daily_limit;
end
$$;
revoke execute on function public.switch_booking(uuid, int) from public, anon, authenticated;
grant execute on function public.switch_booking(uuid, int) to service_role;
