-- Adds the order doctors appear in on the list (1 = first), so the database keeps
-- the same order the sample files had. The AI search (step 4) will rank by best match instead.
alter table public.doctors add column list_order int not null default 0;
