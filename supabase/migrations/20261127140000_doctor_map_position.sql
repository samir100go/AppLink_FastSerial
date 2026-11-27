-- Adds each doctor's place on the map (for the map view on the doctor list).
-- Latitude = how far north, longitude = how far east. A doctor without a position simply gets no pin.
alter table public.doctors add column latitude numeric(8, 5);
alter table public.doctors add column longitude numeric(8, 5);
