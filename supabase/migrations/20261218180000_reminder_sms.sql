-- Reminder SMS the evening before the visit (Backend 3, 18 Dec; the user's choices: 6 PM, estimated time).
-- Remembers when a booking's reminder was sent, so nobody gets it twice. Empty = not sent.
-- Only our Azure server can read or change bookings, as before.
alter table public.bookings add column reminder_sent_at timestamptz;
