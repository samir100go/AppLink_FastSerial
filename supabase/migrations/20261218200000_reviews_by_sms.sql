-- Reviews by SMS (Backend 3, 18 Dec; the user's design): at 10 PM on the day of the visit we ask, the patient
-- texts "serial Rahim 5 Very kind doctor", and the review is on the doctor's page right away.

-- 1. Bookings remember when we asked for a review and when it came, so there is only one review per visit.
--    The link is kept here, not on the reviews table, because everyone can read reviews.
alter table public.bookings
  add column review_asked_at timestamptz,
  add column reviewed_at timestamptz,
  add column review_id text unique references public.reviews (id) on delete set null;

-- 2. Saves a review for the last visit we asked this patient about (in the last 30 days, not reviewed yet) and
--    updates the doctor's star bars, number of reviews and rating. Gives back saved, or nothing_to_review.
create function public.add_sms_review(p_patient uuid, p_author text, p_stars int, p_text text)
returns table (outcome text, new_review text, reviewed_doctor text)
language plpgsql security definer set search_path = ''
as $$
declare
  v public.bookings;
  v_id text := 'sms-' || gen_random_uuid()::text;
begin
  select * into v from public.bookings b
    where b.patient_id = p_patient and b.status = 'confirmed' and b.reviewed_at is null
      and b.review_asked_at > now() - interval '30 days'
    order by b.review_asked_at desc, b.id limit 1 for update;
  if not found then
    return query select 'nothing_to_review'::text, null::text, null::text;
    return;
  end if;
  insert into public.reviews (id, doctor_id, date, stars, reason, author, text)
    values (v_id, v.doctor_id, (now() at time zone 'Asia/Dhaka')::date, p_stars, null, p_author, p_text);
  update public.bookings set reviewed_at = now(), review_id = v_id where id = v.id;
  perform private.count_review(v.doctor_id, p_stars, 1);
  return query select 'saved'::text, v_id, v.doctor_id;
end
$$;

-- Adds (p_step 1) or takes away (p_step -1) one review in a doctor's star bars, total and rating.
create function private.count_review(p_doctor text, p_stars int, p_step int) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.doctors d
     set star_counts[6 - p_stars] = greatest(0, d.star_counts[6 - p_stars] + p_step),
         review_count = greatest(0, d.review_count + p_step)
   where d.id = p_doctor;
  update public.doctors d
     set rating = round((5 * d.star_counts[1] + 4 * d.star_counts[2] + 3 * d.star_counts[3] + 2 * d.star_counts[4]
                         + d.star_counts[5])::numeric / (select sum(n) from unnest(d.star_counts) as n), 1)
   where d.id = p_doctor and (select sum(n) from unnest(d.star_counts) as n) > 0;
end
$$;

-- 3. Takes a review that came by SMS off the website again (e.g. a rude one) and corrects the doctor's numbers.
create function public.remove_sms_review(p_review text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_doctor text;
  v_stars int;
begin
  delete from public.reviews r where r.id = p_review and r.id like 'sms-%' returning r.doctor_id, r.stars into v_doctor, v_stars;
  if v_doctor is null then return false; end if;
  perform private.count_review(v_doctor, v_stars, -1);
  return true;
end
$$;

revoke execute on function public.add_sms_review(uuid, text, int, text), public.remove_sms_review(text), private.count_review(text, int, int)
  from public, anon, authenticated;
grant execute on function public.add_sms_review(uuid, text, int, text), public.remove_sms_review(text) to service_role;
