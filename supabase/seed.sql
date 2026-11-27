-- FastSerial sample data. ALL names, reviews and numbers are made up for the demo.
-- This file fills the tables created in supabase/migrations/.
-- Running it again is safe: rows with the same id are updated, not duplicated.
-- 17 doctors (8 heart, 3 skin, 6 kidney), 136 reviews.

-- Doctor types (the AI search picks one of these)
insert into public.doctor_types (id, sort_order) values
  ('heart', 1),
  ('skin', 2),
  ('kidney', 3)
on conflict (id) do update set sort_order = excluded.sort_order;

-- "What brings you in?" reasons for each doctor type (the words shown on screen are in frontend/src/data/words.ts)
insert into public.care_reasons (id, doctor_type, sort_order) values
  ('checkup', 'heart', 1),
  ('bp', 'heart', 2),
  ('palpitations', 'heart', 3),
  ('cholesterol', 'heart', 4),
  ('afterHeartAttack', 'heart', 5),
  ('heartFailure', 'heart', 6),
  ('acne', 'skin', 1),
  ('itchyRash', 'skin', 2),
  ('fungalInfection', 'skin', 3),
  ('hairLoss', 'skin', 4),
  ('pigmentation', 'skin', 5),
  ('kidneyCheck', 'kidney', 1),
  ('ckd', 'kidney', 2),
  ('dialysis', 'kidney', 3),
  ('kidneyStones', 'kidney', 4),
  ('swelling', 'kidney', 5)
on conflict (id) do update set doctor_type = excluded.doctor_type, sort_order = excluded.sort_order;

-- Heart doctors
insert into public.doctors (id, doctor_type, name, gender, degrees, specialty, rating, review_count, star_counts, insights, fee, distance_km, area, address, notes, badge, chamber_start, chamber_end, off_days, serials_left, list_order) values
  ('nusrat-jahan', 'heart', 'Dr. Nusrat Jahan', 'female', 'MBBS, FCPS (Cardiology)', 'Cardiologist', 4.9, 412, '{370,33,5,2,2}', '[{"good":true,"text":"Explains ECG reports line by line"},{"good":true,"text":"Evening chamber suits people coming after office"},{"good":true,"text":"ECG done on site, in the same visit"},{"good":false,"text":"Thursday evenings get crowded, so waits can run long"}]'::jsonb, 1000, 1.2, 'Banani', 'House 42, Road 11, Banani, Dhaka 1213', 'New patients welcome · Evening chamber · ECG on site', 'topRated', 17, 21, '{5}', '{0,5,7,11,12,12,8,12,13,12,13,13,13,10}', 1),
  ('tanvir-chowdhury', 'heart', 'Dr. Tanvir Ahmed Chowdhury', 'male', 'MBBS, MD (Cardiology)', 'Cardiologist', 4.8, 267, '{225,30,7,3,2}', '[{"good":true,"text":"Echo and ECG in the same building, no running around"},{"good":true,"text":"Late chamber suits people who work until evening"},{"good":true,"text":"Explains cholesterol and heart reports in simple words"},{"good":false,"text":"Test costs were sometimes higher than patients were told"}]'::jsonb, 1200, 1.9, 'Gulshan 1', 'Gulshan Avenue, Gulshan 1, Dhaka 1212', 'Echo and ECG in the same building · Late chamber', null, 18, 22, '{5}', '{3,5,3,6,3,0,4,4,6,2,0,5,3,4}', 2),
  ('arif-hossain', 'heart', 'Dr. Arif Hossain', 'male', 'MBBS, MD (Cardiology)', 'Cardiologist', 5, 9, '{9,0,0,0,0}', '[{"good":true,"text":"Gives 15–20 minutes to every patient"},{"good":true,"text":"Lowest fee of the nearby heart doctors"},{"good":true,"text":"Asks about sleep, diet and stress, not just medicine"},{"good":false,"text":"New doctor, only 9 reviews so far"}]'::jsonb, 600, 0.8, 'Mohakhali', 'Wireless Gate, Mohakhali, Dhaka 1212', 'New doctor · Gives at least 15 minutes per patient', 'rising', 18, 21, '{5}', '{6,8,9,7,8,9,8,9,9,8,9,9,8,9}', 3),
  ('farhana-rahman', 'heart', 'Dr. Farhana Rahman', 'female', 'MBBS, MD (Cardiology), FACC', 'Interventional cardiologist', 4.7, 158, '{126,22,6,2,2}', '[{"good":true,"text":"Very experienced with angiograms and stenting"},{"good":true,"text":"Same-week serials are easy to get"},{"good":true,"text":"Shows scans on screen and explains them"},{"good":false,"text":"Follow-up visits are charged the full fee"}]'::jsonb, 1500, 3.1, 'Mohakhali', 'Bir Uttam AK Khandakar Road, Mohakhali, Dhaka 1212', 'Angiogram and stenting · Same-week serials', null, 15, 19, '{5}', '{2,0,4,4,0,3,1,0,2,5,5,0,2,3}', 4),
  ('sabrina-islam', 'heart', 'Dr. Sabrina Islam', 'female', 'MBBS, MD (Cardiology)', 'Cardiologist', 4.9, 42, '{38,3,1,0,0}', '[{"good":true,"text":"Listens carefully and leaves room for questions"},{"good":true,"text":"Detailed diet and blood pressure advice"},{"good":true,"text":"Evening chamber"},{"good":false,"text":"The chamber is hard to find in Niketan the first time"}]'::jsonb, 1000, 2.4, 'Niketan', 'Road 2, Niketan, Gulshan 1, Dhaka 1212', 'Diet and blood pressure advice · Evening chamber', null, 17, 20, '{5}', '{1,2,3,0,2,4,2,3,2,2,0,3,2,3}', 5),
  ('mahmudul-hasan', 'heart', 'Dr. Mahmudul Hasan', 'male', 'MBBS, FCPS (Medicine), MD (Cardiology)', 'Cardiologist', 4.7, 203, '{158,31,9,3,2}', '[{"good":true,"text":"Runs a dedicated heart failure clinic"},{"good":true,"text":"Explains treatment plans to the whole family"},{"good":true,"text":"Evening chamber suits working patients"},{"good":false,"text":"Waits can run 30–40 minutes past the serial time"}]'::jsonb, 1200, 3.8, 'Dhanmondi', 'Road 27, Dhanmondi, Dhaka 1209', 'Heart failure clinic · Evening chamber', null, 17, 21, '{3,5}', '{3,4,0,5,2,0,3,3,4,0,6,2,1,4}', 6),
  ('sharmin-akter', 'heart', 'Dr. Sharmin Akter', 'female', 'MBBS, MD (Pediatric Cardiology)', 'Pediatric cardiologist', 4.8, 121, '{100,16,3,1,1}', '[{"good":true,"text":"Very good with children and nervous parents"},{"good":true,"text":"Explains heart problems with simple drawings"},{"good":true,"text":"Talks to teenagers directly, not just to parents"},{"good":false,"text":"Morning chamber only, and free serials go fast"}]'::jsonb, 1000, 4.4, 'Dhanmondi', 'Satmasjid Road, Dhanmondi, Dhaka 1209', 'Children and teens · Morning chamber', null, 10, 13, '{1,5}', '{0,2,3,0,4,2,3,2,0,3,3,0,2,3}', 7),
  ('kazi-rafiqul-islam', 'heart', 'Dr. Kazi Rafiqul Islam', 'male', 'MBBS, FCPS (Medicine), MD (Cardiology)', 'Cardiologist', 4.6, 176, '{125,36,10,3,2}', '[{"good":true,"text":"Short waiting times"},{"good":true,"text":"Lower fee than chambers in central Dhaka"},{"good":true,"text":"Careful follow-up after a heart attack"},{"good":false,"text":"Some patients feel the consultation is quick"}]'::jsonb, 800, 5.2, 'Mirpur 10', 'Mirpur Road, Mirpur 10, Dhaka 1216', 'Short wait times · Lower fee', null, 16, 20, '{5}', '{4,3,2,6,5,4,3,4,3,2,5,4,3,4}', 8)
on conflict (id) do update set doctor_type = excluded.doctor_type, name = excluded.name, gender = excluded.gender, degrees = excluded.degrees, specialty = excluded.specialty, rating = excluded.rating, review_count = excluded.review_count, star_counts = excluded.star_counts, insights = excluded.insights, fee = excluded.fee, distance_km = excluded.distance_km, area = excluded.area, address = excluded.address, notes = excluded.notes, badge = excluded.badge, chamber_start = excluded.chamber_start, chamber_end = excluded.chamber_end, off_days = excluded.off_days, serials_left = excluded.serials_left, list_order = excluded.list_order;

-- Skin doctors
insert into public.doctors (id, doctor_type, name, gender, degrees, specialty, rating, review_count, star_counts, insights, fee, distance_km, area, address, notes, badge, chamber_start, chamber_end, off_days, serials_left, list_order) values
  ('tahmina-sultana', 'skin', 'Dr. Tahmina Sultana', 'female', 'MBBS, FCPS (Dermatology & Venereology)', 'Dermatologist', 4.8, 298, '{252,33,8,3,2}', '[{"good":true,"text":"Explains what causes acne, not just which medicine to take"},{"good":true,"text":"Gentle with children''s eczema"},{"good":true,"text":"Honest about fairness creams that harm the skin"},{"good":false,"text":"Serials run out early in the day"}]'::jsonb, 1000, 1.5, 'Banani', 'Road 17, Banani, Dhaka 1213', 'Acne and eczema clinic · Evening chamber', 'topRated', 17, 21, '{5}', '{0,3,6,8,10,9,7,10,11,10,12,11,12,9}', 1),
  ('rezwan-karim', 'skin', 'Dr. Rezwan Karim', 'male', 'MBBS, DDV, MD (Dermatology)', 'Dermatologist', 4.6, 134, '{98,22,9,3,2}', '[{"good":true,"text":"Clears fungal infections that keep coming back"},{"good":true,"text":"Fee lower than nearby clinics"},{"good":true,"text":"Finds the cause of allergies and hives"},{"good":false,"text":"Visits can feel rushed on busy evenings"}]'::jsonb, 800, 2.7, 'Tejgaon', 'Tejgaon-Gulshan Link Road, Tejgaon, Dhaka 1208', 'Fungal infections and allergies · Lower fee', null, 16, 20, '{5}', '{5,6,4,7,6,3,5,6,7,4,6,5,6,7}', 2),
  ('nabila-haque', 'skin', 'Dr. Nabila Haque', 'female', 'MBBS, MD (Dermatology)', 'Dermatologist', 5, 11, '{11,0,0,0,0}', '[{"good":true,"text":"Spends extra time on first visits"},{"good":true,"text":"Looks for the cause of hair fall (iron, thyroid)"},{"good":true,"text":"Lowest fee for a skin specialist nearby"},{"good":false,"text":"New doctor, so only a few reviews so far"}]'::jsonb, 700, 0.9, 'Mohakhali DOHS', 'Road 5, Mohakhali DOHS, Dhaka 1206', 'New doctor · Hair and scalp care', 'rising', 18, 21, '{5}', '{7,8,9,8,9,9,8,9,9,8,9,9,8,9}', 3)
on conflict (id) do update set doctor_type = excluded.doctor_type, name = excluded.name, gender = excluded.gender, degrees = excluded.degrees, specialty = excluded.specialty, rating = excluded.rating, review_count = excluded.review_count, star_counts = excluded.star_counts, insights = excluded.insights, fee = excluded.fee, distance_km = excluded.distance_km, area = excluded.area, address = excluded.address, notes = excluded.notes, badge = excluded.badge, chamber_start = excluded.chamber_start, chamber_end = excluded.chamber_end, off_days = excluded.off_days, serials_left = excluded.serials_left, list_order = excluded.list_order;

-- Kidney doctors
insert into public.doctors (id, doctor_type, name, gender, degrees, specialty, rating, review_count, star_counts, insights, fee, distance_km, area, address, notes, badge, chamber_start, chamber_end, off_days, serials_left, list_order) values
  ('shafiqul-alam', 'kidney', 'Dr. Shafiqul Alam', 'male', 'MBBS, FCPS (Medicine), MD (Nephrology)', 'Nephrologist', 4.8, 341, '{290,36,9,4,2}', '[{"good":true,"text":"Dialysis unit in the same hospital, and he visits it himself"},{"good":true,"text":"Explains kidney disease stages simply"},{"good":true,"text":"Works with your diabetes doctor so medicines don''t clash"},{"good":false,"text":"Higher fee, and waits can run past an hour"}]'::jsonb, 1500, 2.2, 'Gulshan 2', 'Road 90, Gulshan 2, Dhaka 1212', 'Dialysis unit in the same hospital · Evening chamber', 'topRated', 17, 21, '{5}', '{1,0,3,4,2,0,3,5,4,2,6,3,5,4}', 1),
  ('rokeya-begum', 'kidney', 'Dr. Rokeya Begum', 'female', 'MBBS, MD (Nephrology)', 'Nephrologist', 4.7, 187, '{143,32,8,2,2}', '[{"good":true,"text":"Explains kidney reports in simple Bangla"},{"good":true,"text":"Diabetes and kidney care in one clinic"},{"good":true,"text":"Patient and kind with elderly patients"},{"good":false,"text":"Afternoon chamber is hard to reach after office"}]'::jsonb, 1200, 3.4, 'Badda', 'Pragati Sarani, Middle Badda, Dhaka 1212', 'Diabetes and kidney clinic · Explains reports in Bangla', null, 15, 19, '{5}', '{3,4,2,5,4,3,4,5,3,4,5,4,3,5}', 2),
  ('imtiaz-hossain', 'kidney', 'Dr. Imtiaz Hossain', 'male', 'MBBS, MD (Nephrology)', 'Nephrologist', 4.5, 96, '{66,19,6,3,2}', '[{"good":true,"text":"Finds out why kidney stones keep coming back"},{"good":true,"text":"Sees stone pain the same morning, with ultrasound on site"},{"good":true,"text":"Avoids unnecessary surgery and tests"},{"good":false,"text":"Morning chamber means taking leave, and it can get crowded"}]'::jsonb, 1000, 4.6, 'Farmgate', 'Green Road, Farmgate, Dhaka 1215', 'Kidney stone clinic · Morning chamber · Ultrasound on site', null, 9, 12, '{5}', '{2,3,4,0,3,4,2,3,4,0,3,4,3,2}', 3)
on conflict (id) do update set doctor_type = excluded.doctor_type, name = excluded.name, gender = excluded.gender, degrees = excluded.degrees, specialty = excluded.specialty, rating = excluded.rating, review_count = excluded.review_count, star_counts = excluded.star_counts, insights = excluded.insights, fee = excluded.fee, distance_km = excluded.distance_km, area = excluded.area, address = excluded.address, notes = excluded.notes, badge = excluded.badge, chamber_start = excluded.chamber_start, chamber_end = excluded.chamber_end, off_days = excluded.off_days, serials_left = excluded.serials_left, list_order = excluded.list_order;

-- More kidney doctors (added 27 Nov by the Backend window for the AI agent demo). All three fit the
-- template's Bangla example: evening chamber (open past 8 PM), within 3 km of Mohakhali, fee up to ৳1,000,
-- free serials every day except Friday. Exactly one woman, so "I'd prefer a female doctor" leaves 1.
insert into public.doctors (id, doctor_type, name, gender, degrees, specialty, rating, review_count, star_counts, insights, fee, distance_km, area, address, notes, badge, chamber_start, chamber_end, off_days, serials_left, list_order) values
  ('anisur-rahman', 'kidney', 'Dr. Anisur Rahman', 'male', 'MBBS, MD (Nephrology)', 'Nephrologist', 4.6, 112, '{84,19,5,2,2}', '[{"good":true,"text":"Evening chamber that suits office workers"},{"good":true,"text":"Checks blood pressure and kidney reports together"},{"good":true,"text":"Takes time to answer every question"},{"good":false,"text":"Small waiting room gets crowded after 7 PM"}]'::jsonb, 800, 1.4, 'Mohakhali', 'Amtoli, Mohakhali, Dhaka 1212', 'Evening chamber · Kidney and blood pressure clinic', null, 17, 21, '{5}', '{4,6,5,7,3,5,6,4,5,7,6,5,4,6}', 4),
  ('farzana-yasmin', 'kidney', 'Dr. Farzana Yasmin', 'female', 'MBBS, FCPS (Medicine), MD (Nephrology)', 'Nephrologist', 4.8, 156, '{132,17,4,2,1}', '[{"good":true,"text":"Explains creatinine and other reports in simple Bangla"},{"good":true,"text":"Never rushes: visits feel unhurried, even late in the evening"},{"good":true,"text":"Written diet plan for kidney patients"},{"good":false,"text":"Popular, so evening serials fill up fast"}]'::jsonb, 1000, 2.3, 'Banani', 'Road 27, Banani, Dhaka 1213', 'Evening chamber · Explains reports in simple Bangla', null, 18, 22, '{5}', '{3,5,4,2,6,4,3,5,2,4,5,3,4,2}', 5),
  ('kamrul-ahsan', 'kidney', 'Dr. Kamrul Ahsan', 'male', 'MBBS, MD (Nephrology)', 'Nephrologist', 4.4, 38, '{24,9,3,1,1}', '[{"good":true,"text":"Low fee for a kidney specialist"},{"good":true,"text":"Unhurried visits, even late in the evening"},{"good":true,"text":"Calls back after your test results come in"},{"good":false,"text":"Newer doctor with fewer reviews so far"}]'::jsonb, 600, 2.9, 'Tejgaon', 'Tejgaon Industrial Area, Dhaka 1208', 'Evening chamber · Unhurried visits', 'rising', 16, 20, '{5}', '{8,9,7,9,8,6,9,8,7,9,8,9,7,8}', 6)
on conflict (id) do update set doctor_type = excluded.doctor_type, name = excluded.name, gender = excluded.gender, degrees = excluded.degrees, specialty = excluded.specialty, rating = excluded.rating, review_count = excluded.review_count, star_counts = excluded.star_counts, insights = excluded.insights, fee = excluded.fee, distance_km = excluded.distance_km, area = excluded.area, address = excluded.address, notes = excluded.notes, badge = excluded.badge, chamber_start = excluded.chamber_start, chamber_end = excluded.chamber_end, off_days = excluded.off_days, serials_left = excluded.serials_left, list_order = excluded.list_order;

-- Reviews: Dr. Nusrat Jahan
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('nusrat-jahan-1', 'nusrat-jahan', '2026-11-21', 5, null, 'Sadia K.', 'Explained my ECG line by line and never rushed me. The evening chamber made it easy to come after office.'),
  ('nusrat-jahan-2', 'nusrat-jahan', '2026-11-14', 5, 'checkup', 'Imran S.', 'Thorough check-up for my father. She went through every report and told us exactly what to watch for.'),
  ('nusrat-jahan-3', 'nusrat-jahan', '2026-11-03', 4, null, 'Kamal U.', 'Excellent doctor, but the chamber was crowded on Thursday evening and I waited almost an hour past my serial.'),
  ('nusrat-jahan-4', 'nusrat-jahan', '2026-10-22', 5, 'bp', 'Rafiq H.', 'My pressure was 160/100 for months. She changed one medicine and gave me a simple salt plan. Normal for six weeks now.'),
  ('nusrat-jahan-5', 'nusrat-jahan', '2026-10-15', 5, 'checkup', 'Tasnim R.', 'Came for a heart check before starting a new job. Quick ECG, clear explanation, and no unnecessary tests.'),
  ('nusrat-jahan-6', 'nusrat-jahan', '2026-10-09', 5, 'palpitations', 'Mitu A.', 'I was scared my heart was skipping beats. She did an ECG on the spot and calmly explained it was harmless.'),
  ('nusrat-jahan-7', 'nusrat-jahan', '2026-09-28', 5, 'bp', 'Abdul M.', 'She explained why my blood pressure stays high in the morning and changed the timing of my tablets. Small change, big difference.'),
  ('nusrat-jahan-8', 'nusrat-jahan', '2026-09-12', 5, null, 'Fahim C.', 'Very polite and patient with my elderly mother. Wrote everything clearly on the prescription.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Tanvir Ahmed Chowdhury
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('tanvir-chowdhury-1', 'tanvir-chowdhury', '2026-11-18', 5, null, 'Nabila R.', 'Calm and patient. The echo was done in the same building, so I didn''t have to go anywhere else.'),
  ('tanvir-chowdhury-2', 'tanvir-chowdhury', '2026-11-06', 5, null, 'Arman H.', 'His late chamber is a lifesaver for shop owners like me. I came at 9 PM and he still gave me proper time.'),
  ('tanvir-chowdhury-3', 'tanvir-chowdhury', '2026-10-27', 4, null, 'Sumaiya P.', 'Good doctor with clear advice. Parking near Gulshan Avenue in the evening is difficult, though.'),
  ('tanvir-chowdhury-4', 'tanvir-chowdhury', '2026-10-19', 5, 'cholesterol', 'Nazmul B.', 'My cholesterol was very high. He explained the numbers clearly and the medicine is working. Next test in three months.'),
  ('tanvir-chowdhury-5', 'tanvir-chowdhury', '2026-10-02', 5, 'cholesterol', 'Faisal A.', 'Explained good and bad cholesterol with a simple drawing. First time I actually understood my report.'),
  ('tanvir-chowdhury-6', 'tanvir-chowdhury', '2026-09-24', 5, 'heartFailure', 'Tania R.', 'He has looked after my mother''s heart failure for two years. Always checks her swelling and explains everything to the family.'),
  ('tanvir-chowdhury-7', 'tanvir-chowdhury', '2026-09-10', 5, 'heartFailure', 'Rumana K.', 'My uncle''s breathing got better after he adjusted the water tablets. The chamber called us two days later to check on him.'),
  ('tanvir-chowdhury-8', 'tanvir-chowdhury', '2026-08-29', 3, null, 'Mizanur R.', 'The consultation was good, but the echo cost more than I was told at reception.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Arif Hossain
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('arif-hossain-1', 'arif-hossain', '2026-11-19', 5, null, 'Rakib H.', 'Spent almost 20 minutes with me on the first visit. Clear about every test he ordered and why.'),
  ('arif-hossain-2', 'arif-hossain', '2026-11-08', 5, 'checkup', 'Omar F.', 'Took his time with my yearly check-up and explained my cholesterol and sugar reports in simple words.'),
  ('arif-hossain-3', 'arif-hossain', '2026-11-01', 5, 'checkup', 'Nadia S.', 'I was nervous about my first heart check-up. He explained each step before doing it and never made me feel rushed.'),
  ('arif-hossain-4', 'arif-hossain', '2026-10-25', 5, 'bp', 'Shirin A.', 'Young doctor but very careful. He checked my pressure twice and asked about my sleep and stress, not just medicine.'),
  ('arif-hossain-5', 'arif-hossain', '2026-10-18', 5, null, 'Jahid M.', 'Lowest fee in the area, and he still gave me more time than doctors who charge double.'),
  ('arif-hossain-6', 'arif-hossain', '2026-10-11', 5, 'bp', 'Parvin A.', 'He asked about my diet, sleep and work stress before writing anything. My pressure is better with fewer tablets.'),
  ('arif-hossain-7', 'arif-hossain', '2026-09-30', 5, null, 'Sohel R.', 'Young, careful and honest. He told me I didn''t need an expensive test that another clinic had suggested.'),
  ('arif-hossain-8', 'arif-hossain', '2026-09-17', 5, null, 'Lipi D.', 'Easy to find near Wireless Gate, and my serial was called on time.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Farhana Rahman
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('farhana-rahman-1', 'farhana-rahman', '2026-10-30', 5, null, 'Tahmid A.', 'Got a serial the same week. She showed me my angiogram on screen and explained the blockage simply.'),
  ('farhana-rahman-2', 'farhana-rahman', '2026-10-20', 4, null, 'Rina B.', 'Very skilled, and honest about the risks of the angiogram. The afternoon chamber is hard to reach from office.'),
  ('farhana-rahman-3', 'farhana-rahman', '2026-10-07', 5, null, 'Shahed K.', 'My father needed a stent urgently. She arranged everything within two days and checked on him in the ward every morning.'),
  ('farhana-rahman-4', 'farhana-rahman', '2026-09-25', 3, null, 'Moinul H.', 'Good doctor, but every follow-up visit costs the full fee, which adds up quickly.'),
  ('farhana-rahman-5', 'farhana-rahman', '2026-09-21', 5, 'afterHeartAttack', 'Habib U.', 'She did my stenting after my heart attack and still follows up every month. I trust her completely.'),
  ('farhana-rahman-6', 'farhana-rahman', '2026-09-08', 5, 'afterHeartAttack', 'Delwar H.', 'After my heart attack I was scared to walk. She gave me a step-by-step plan, and now I walk 30 minutes every day.'),
  ('farhana-rahman-7', 'farhana-rahman', '2026-08-26', 5, null, 'Anika T.', 'Showed me the blocked artery on screen before and after the stent. Seeing it made everything less frightening.'),
  ('farhana-rahman-8', 'farhana-rahman', '2026-08-12', 4, null, 'Jamal U.', 'Experienced and confident. The reception staff could be friendlier.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Sabrina Islam
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('sabrina-islam-1', 'sabrina-islam', '2026-11-16', 5, null, 'Nasrin A.', 'She listened to everything and let me ask all my questions. Also explained what to eat to keep my pressure down.'),
  ('sabrina-islam-2', 'sabrina-islam', '2026-11-04', 5, null, 'Rehana P.', 'She gave me a written diet chart in Bangla that my whole family now follows.'),
  ('sabrina-islam-3', 'sabrina-islam', '2026-10-26', 5, 'bp', 'Kamrul I.', 'Very detailed about diet and walking. My pressure is finally under control without adding more tablets.'),
  ('sabrina-islam-4', 'sabrina-islam', '2026-10-21', 5, null, 'Tanjim S.', 'Never once looked at her watch. I asked every question I had written down.'),
  ('sabrina-islam-5', 'sabrina-islam', '2026-10-12', 5, 'palpitations', 'Lamia T.', 'Arranged a 24-hour heart monitor and called me herself with the result. Very reassuring.'),
  ('sabrina-islam-6', 'sabrina-islam', '2026-10-03', 5, 'bp', 'Mahfuz A.', 'Checked my pressure in both arms and taught me how to measure it properly at home.'),
  ('sabrina-islam-7', 'sabrina-islam', '2026-09-19', 4, null, 'Shampa D.', 'Very kind doctor. The chamber is a bit hard to find inside Niketan the first time.'),
  ('sabrina-islam-8', 'sabrina-islam', '2026-09-02', 5, 'palpitations', 'Hasib R.', 'Explained that my racing heart was linked to too much tea and stress. I cut down and it settled.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Mahmudul Hasan
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('mahmudul-hasan-1', 'mahmudul-hasan', '2026-10-29', 4, null, 'Farzana Y.', 'Waited about 40 minutes past my serial time, but the consultation itself was excellent.'),
  ('mahmudul-hasan-2', 'mahmudul-hasan', '2026-10-23', 5, null, 'Monir H.', 'Explained my mother''s condition to the whole family and wrote down the warning signs to watch for at home.'),
  ('mahmudul-hasan-3', 'mahmudul-hasan', '2026-10-14', 5, 'afterHeartAttack', 'Sabbir H.', 'After my heart attack he made a clear plan: medicines, walking, diet. Explained everything without scaring me.'),
  ('mahmudul-hasan-4', 'mahmudul-hasan', '2026-09-26', 5, 'heartFailure', 'Rezaul K.', 'His heart failure clinic changed my father''s life. Fewer hospital visits, and he can walk to the mosque again.'),
  ('mahmudul-hasan-5', 'mahmudul-hasan', '2026-09-15', 3, null, 'Kabir H.', 'Serials fill up very early on weekdays. I had to wait four days for a free one.'),
  ('mahmudul-hasan-6', 'mahmudul-hasan', '2026-09-06', 5, 'heartFailure', 'Sharmeen A.', 'His clinic records my weight at every visit. They caught fluid build-up early, before it got serious.'),
  ('mahmudul-hasan-7', 'mahmudul-hasan', '2026-08-30', 5, 'afterHeartAttack', 'Tariq J.', 'Explained every medicine after my heart attack, and why I must never stop them on my own.'),
  ('mahmudul-hasan-8', 'mahmudul-hasan', '2026-08-18', 4, null, 'Ruma S.', 'Good doctor. The reception area gets very crowded in the evening.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Sharmin Akter
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('sharmin-akter-1', 'sharmin-akter', '2026-11-17', 5, null, 'Rubina S.', 'Very good with children. My daughter was not scared at all during the echo.'),
  ('sharmin-akter-2', 'sharmin-akter', '2026-11-02', 5, null, 'Fatema K.', 'My son was born with a small hole in his heart. She explained it with a drawing and told us exactly when to come back.'),
  ('sharmin-akter-3', 'sharmin-akter', '2026-10-24', 4, null, 'Rasel M.', 'Very gentle with my toddler. The morning chamber means taking leave from work, though.'),
  ('sharmin-akter-4', 'sharmin-akter', '2026-10-16', 5, 'palpitations', 'Ayesha M.', 'My 12-year-old had a racing heart at school. She checked him gently and explained it to both of us.'),
  ('sharmin-akter-5', 'sharmin-akter', '2026-10-01', 5, null, 'Shirin S.', 'She talked to my teenage daughter directly, not just to us. My daughter trusts her now.'),
  ('sharmin-akter-6', 'sharmin-akter', '2026-09-23', 5, 'checkup', 'Javed L.', 'Heart check before my son''s sports camp. Quick, clear and friendly.'),
  ('sharmin-akter-7', 'sharmin-akter', '2026-09-09', 5, 'checkup', 'Nusrat B.', 'The school asked for a heart check before swimming lessons. Done in one visit, with an echo.'),
  ('sharmin-akter-8', 'sharmin-akter', '2026-08-27', 4, 'palpitations', 'Kawsar A.', 'Took my son''s fast heartbeat seriously and arranged a heart monitor. Serials were full, so we waited a week.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Kazi Rafiqul Islam
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('kazi-rafiqul-islam-1', 'kazi-rafiqul-islam', '2026-11-15', 5, null, 'Shafiq A.', 'Short wait and a lower fee than other chambers. He checks every report carefully.'),
  ('kazi-rafiqul-islam-2', 'kazi-rafiqul-islam', '2026-11-05', 4, null, 'Babul M.', 'My serial was called almost on time. He is quick, but he answered my questions when I asked.'),
  ('kazi-rafiqul-islam-3', 'kazi-rafiqul-islam', '2026-10-26', 3, null, 'Sonia F.', 'Short wait, but the consultation felt rushed. I had to ask him to explain my report again.'),
  ('kazi-rafiqul-islam-4', 'kazi-rafiqul-islam', '2026-10-17', 5, 'afterHeartAttack', 'Mostafa K.', 'Has looked after me since my heart attack last year. Always on time and honest about what I need.'),
  ('kazi-rafiqul-islam-5', 'kazi-rafiqul-islam', '2026-10-08', 5, 'afterHeartAttack', 'Nurul A.', 'He has followed me since my heart attack two years ago. Always checks my reports carefully and is honest.'),
  ('kazi-rafiqul-islam-6', 'kazi-rafiqul-islam', '2026-09-20', 5, 'cholesterol', 'Maliha N.', 'Explained my cholesterol and sugar together and gave me a diet chart I can actually follow.'),
  ('kazi-rafiqul-islam-7', 'kazi-rafiqul-islam', '2026-09-13', 4, 'cholesterol', 'Afroza B.', 'Clear advice on cholesterol, and the fee is fair.'),
  ('kazi-rafiqul-islam-8', 'kazi-rafiqul-islam', '2026-08-24', 5, null, 'Jewel R.', 'The best option if you live in Mirpur. No need to travel to Gulshan for a good heart doctor.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Tahmina Sultana
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('tahmina-sultana-1', 'tahmina-sultana', '2026-11-20', 5, 'acne', 'Farhan T.', 'I had painful pimples on my face for two years. She explained what was causing them and changed my creams. My skin is clear for the first time since college.'),
  ('tahmina-sultana-2', 'tahmina-sultana', '2026-11-11', 5, 'itchyRash', 'Nasima K.', 'My son''s eczema kept him awake every night. She showed us how to moisturise properly and gave a gentle cream. He sleeps through the night now.'),
  ('tahmina-sultana-3', 'tahmina-sultana', '2026-11-02', 4, null, 'Rubel H.', 'Very knowledgeable, but the Banani chamber is always full. Book early in the day or the serials are gone.'),
  ('tahmina-sultana-4', 'tahmina-sultana', '2026-10-24', 5, 'pigmentation', 'Shanta R.', 'She told me honestly which fairness creams were damaging my skin. Simple sunscreen and one prescription cream faded my dark patches.'),
  ('tahmina-sultana-5', 'tahmina-sultana', '2026-10-13', 5, 'acne', 'Mehedi A.', 'She didn''t just give tablets. She explained diet, pillow covers and not touching my face. I saw results in six weeks.'),
  ('tahmina-sultana-6', 'tahmina-sultana', '2026-09-29', 5, 'itchyRash', 'Laila B.', 'An itchy rash on my arms after a new detergent. She found the cause in one visit and it cleared in a week.'),
  ('tahmina-sultana-7', 'tahmina-sultana', '2026-09-15', 4, null, 'Tarek M.', 'Good treatment, though the medicines she prescribed were a bit expensive.'),
  ('tahmina-sultana-8', 'tahmina-sultana', '2026-09-03', 5, null, 'Jannat F.', 'She listens without judging. I felt comfortable talking about a skin problem I had been hiding for years.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Rezwan Karim
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('rezwan-karim-1', 'rezwan-karim', '2026-11-18', 5, 'fungalInfection', 'Sohag M.', 'Ringworm kept coming back for a year with pharmacy creams. He explained I had to finish the full course and wash clothes in hot water. Finally gone.'),
  ('rezwan-karim-2', 'rezwan-karim', '2026-11-07', 5, 'fungalInfection', 'Rasheda P.', 'Itching under my arms in the summer heat. He prescribed the right antifungal and told me to stop the steroid cream the pharmacy had sold me.'),
  ('rezwan-karim-3', 'rezwan-karim', '2026-10-29', 4, null, 'Azad K.', 'Fair fee and a quick serial. The waiting room has no air conditioning, which is hard in the heat.'),
  ('rezwan-karim-4', 'rezwan-karim', '2026-10-19', 5, 'itchyRash', 'Sharmin N.', 'Hives came up every evening. He tested for allergies and found it was a food. No more antihistamines every day.'),
  ('rezwan-karim-5', 'rezwan-karim', '2026-10-06', 3, null, 'Fahad R.', 'The treatment worked, but the visit felt rushed. I had to ask twice how to use the cream.'),
  ('rezwan-karim-6', 'rezwan-karim', '2026-09-26', 5, 'fungalInfection', 'Bilkis A.', 'The whole family had an itch that passed from one person to the next. He treated all of us together and explained how to stop it spreading.'),
  ('rezwan-karim-7', 'rezwan-karim', '2026-09-14', 5, 'acne', 'Ishrat J.', 'Cheaper than the Gulshan clinics, and my acne is much better. He answers follow-up questions by phone.'),
  ('rezwan-karim-8', 'rezwan-karim', '2026-08-31', 4, 'itchyRash', 'Monir U.', 'Helped with my skin allergy after a new soap. Practical advice and no unnecessary tests.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Nabila Haque
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('nabila-haque-1', 'nabila-haque', '2026-11-21', 5, 'hairLoss', 'Tanzila H.', 'My hair was falling out in handfuls after typhoid. She explained it was temporary, checked my iron, and it''s growing back.'),
  ('nabila-haque-2', 'nabila-haque', '2026-11-12', 5, null, 'Rumi S.', 'New doctor, but she spent 20 minutes on my first visit and wrote everything down clearly.'),
  ('nabila-haque-3', 'nabila-haque', '2026-11-04', 5, 'hairLoss', 'Asif I.', 'Early baldness at 26. She was honest about what works and what is a waste of money. No hard selling.'),
  ('nabila-haque-4', 'nabila-haque', '2026-10-27', 5, 'pigmentation', 'Mou K.', 'Dark patches on my cheeks after pregnancy. She chose treatments that are safe while breastfeeding.'),
  ('nabila-haque-5', 'nabila-haque', '2026-10-16', 5, 'acne', 'Rafi C.', 'Teen acne. She talked to me directly, not just to my mother, and the plan was easy to follow.'),
  ('nabila-haque-6', 'nabila-haque', '2026-10-05', 5, null, 'Shirin D.', 'The lowest fee I found for a skin specialist, and my serial was called on time.'),
  ('nabila-haque-7', 'nabila-haque', '2026-09-24', 5, 'itchyRash', 'Kabir A.', 'Dandruff and an itchy scalp for years. Her shampoo routine fixed it in a month.'),
  ('nabila-haque-8', 'nabila-haque', '2026-09-11', 5, 'hairLoss', 'Pinky R.', 'She found that my thyroid was behind my hair fall and sent me to the right doctor, instead of selling me hair oil.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Shafiqul Alam
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('shafiqul-alam-1', 'shafiqul-alam', '2026-11-19', 5, 'dialysis', 'Hasina B.', 'My husband has dialysis twice a week. Dr. Alam comes to the dialysis unit himself and knows every patient by name.'),
  ('shafiqul-alam-2', 'shafiqul-alam', '2026-11-09', 5, 'ckd', 'Anwar H.', 'Explained my kidney disease stage with a simple chart. With his diet plan my creatinine has stayed stable for a year.'),
  ('shafiqul-alam-3', 'shafiqul-alam', '2026-10-30', 4, null, 'Selina M.', 'Excellent doctor, but expensive, and the tests at the hospital add up.'),
  ('shafiqul-alam-4', 'shafiqul-alam', '2026-10-21', 5, 'dialysis', 'Robiul I.', 'He prepared us for dialysis slowly over months, so my father was not frightened when it started.'),
  ('shafiqul-alam-5', 'shafiqul-alam', '2026-10-10', 5, 'kidneyCheck', 'Nazia T.', 'My creatinine was high on an office health check. He calmly explained what it meant and that it was caught early.'),
  ('shafiqul-alam-6', 'shafiqul-alam', '2026-09-30', 5, 'ckd', 'Golam M.', 'Diabetes damaged my kidneys. He works with my diabetes doctor so my medicines don''t clash.'),
  ('shafiqul-alam-7', 'shafiqul-alam', '2026-09-18', 3, null, 'Arif S.', 'Very skilled, but I waited more than an hour past my serial on a Sunday evening.'),
  ('shafiqul-alam-8', 'shafiqul-alam', '2026-09-05', 5, 'swelling', 'Khadija A.', 'My mother''s legs and face were swelling. He found protein leaking into her urine and started treatment the same day.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Rokeya Begum
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('rokeya-begum-1', 'rokeya-begum', '2026-11-16', 5, 'ckd', 'Shahidul I.', 'She explained my kidney report in simple Bangla and drew how the kidneys filter blood. The first time I understood my illness.'),
  ('rokeya-begum-2', 'rokeya-begum', '2026-11-05', 5, 'kidneyCheck', 'Parveen A.', 'My diabetes doctor saw protein in my urine and sent me to her. She caught it early and changed my blood pressure tablet to protect my kidneys.'),
  ('rokeya-begum-3', 'rokeya-begum', '2026-10-26', 5, null, 'Joynal A.', 'Very patient with old people. She repeated everything for my father without any irritation.'),
  ('rokeya-begum-4', 'rokeya-begum', '2026-10-15', 4, 'swelling', 'Lucky S.', 'Treated my ankle swelling well. The afternoon chamber is hard if you work in an office.'),
  ('rokeya-begum-5', 'rokeya-begum', '2026-10-04', 5, 'ckd', 'Habibur R.', 'She gave me a written list of foods to avoid, in Bangla. My wife now cooks with less salt for the whole family.'),
  ('rokeya-begum-6', 'rokeya-begum', '2026-09-22', 5, 'kidneyCheck', 'Mamun K.', 'High creatinine scared me. She tested again after I stopped my painkillers, and it went back to normal.'),
  ('rokeya-begum-7', 'rokeya-begum', '2026-09-10', 4, null, 'Sultana F.', 'Good doctor. Traffic on Pragati Sarani makes the chamber hard to reach in the afternoon.'),
  ('rokeya-begum-8', 'rokeya-begum', '2026-08-28', 5, 'dialysis', 'Nurjahan B.', 'She helped us choose between home and hospital dialysis and was honest about the costs.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Imtiaz Hossain
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('imtiaz-hossain-1', 'imtiaz-hossain', '2026-11-13', 5, 'kidneyStones', 'Shakil A.', 'My third kidney stone in two years. He tested my urine and blood, found the cause, and gave me a drinking plan. No new stones since.'),
  ('imtiaz-hossain-2', 'imtiaz-hossain', '2026-11-01', 4, 'kidneyStones', 'Rina D.', 'He explained how much water I really need in Dhaka''s heat. The morning chamber means taking leave from work.'),
  ('imtiaz-hossain-3', 'imtiaz-hossain', '2026-10-22', 5, null, 'Mostak H.', 'Honest doctor. He told me I didn''t need surgery for a small stone, and it passed with medicine.'),
  ('imtiaz-hossain-4', 'imtiaz-hossain', '2026-10-12', 3, null, 'Tasnuva K.', 'Good advice, but the chamber was crowded and the assistant was rude.'),
  ('imtiaz-hossain-5', 'imtiaz-hossain', '2026-09-29', 5, 'kidneyCheck', 'Zakir H.', 'Checked my kidneys before I started a new arthritis medicine. Quick, clear and not expensive.'),
  ('imtiaz-hossain-6', 'imtiaz-hossain', '2026-09-16', 4, 'kidneyStones', 'Faruk B.', 'The stone pain was terrible. He saw me the same morning and arranged an ultrasound downstairs.'),
  ('imtiaz-hossain-7', 'imtiaz-hossain', '2026-09-02', 5, 'swelling', 'Shilpi M.', 'My face was puffy every morning. He found a kidney infection early and treated it.'),
  ('imtiaz-hossain-8', 'imtiaz-hossain', '2026-08-20', 5, 'ckd', 'Abul K.', 'He follows my mild kidney disease every three months and never asks for unnecessary tests.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Anisur Rahman
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('anisur-rahman-1', 'anisur-rahman', '2026-11-20', 5, 'swelling', 'Rashed K.', 'My legs were swollen for weeks and my blood pressure was high. He checked my kidney tests and blood pressure together, and the swelling went down within a month.'),
  ('anisur-rahman-2', 'anisur-rahman', '2026-11-09', 5, 'ckd', 'Shirin A.', 'He explained my creatinine and eGFR numbers patiently and told me exactly which painkillers to avoid.'),
  ('anisur-rahman-3', 'anisur-rahman', '2026-10-30', 4, 'swelling', 'Monir H.', 'Puffy eyes every morning scared me. He found protein in my urine early. The waiting room is small and crowded after 7.'),
  ('anisur-rahman-4', 'anisur-rahman', '2026-10-18', 5, 'kidneyCheck', 'Fahmida R.', 'I could come straight after office. He was calm and unhurried, and answered all my questions.'),
  ('anisur-rahman-5', 'anisur-rahman', '2026-10-06', 5, 'ckd', 'Abul B.', 'A clear plan for my chronic kidney disease: how much salt and water, and which tests to repeat every three months.'),
  ('anisur-rahman-6', 'anisur-rahman', '2026-09-24', 4, null, 'Sohel M.', 'Good doctor and a fair fee. The chamber is easy to find in Mohakhali.'),
  ('anisur-rahman-7', 'anisur-rahman', '2026-09-12', 5, 'swelling', 'Nasima T.', 'He changed my blood pressure tablet to one that protects the kidneys. My ankle swelling is gone.'),
  ('anisur-rahman-8', 'anisur-rahman', '2026-08-30', 4, 'kidneyStones', 'Tanvir S.', 'Sent me for the right ultrasound and explained why my stones formed.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Farzana Yasmin
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('farzana-yasmin-1', 'farzana-yasmin', '2026-11-22', 5, 'swelling', 'Rumana P.', 'My face and legs were swollen and I was waking at night to pass urine. She explained my report in simple Bangla and never rushed me.'),
  ('farzana-yasmin-2', 'farzana-yasmin', '2026-11-12', 5, 'ckd', 'Delwar H.', 'She drew a picture to show what a creatinine of 1.8 means. For the first time I understood my kidney disease.'),
  ('farzana-yasmin-3', 'farzana-yasmin', '2026-11-01', 5, 'swelling', 'Selina K.', 'As a woman I felt comfortable telling her everything. She found that my swelling came from my kidneys, not my heart.'),
  ('farzana-yasmin-4', 'farzana-yasmin', '2026-10-20', 5, 'ckd', 'Kamal U.', 'An unhurried visit even at 9 PM. She gave my mother a written diet plan for her kidney disease.'),
  ('farzana-yasmin-5', 'farzana-yasmin', '2026-10-08', 4, 'kidneyCheck', 'Arif M.', 'Excellent doctor, but evening serials fill up fast, so book early.'),
  ('farzana-yasmin-6', 'farzana-yasmin', '2026-09-27', 5, 'dialysis', 'Jahanara B.', 'She prepared us for dialysis slowly and honestly, and explained every option.'),
  ('farzana-yasmin-7', 'farzana-yasmin', '2026-09-15', 5, null, 'Imran H.', 'She read all my old reports before deciding anything. Worth the wait.'),
  ('farzana-yasmin-8', 'farzana-yasmin', '2026-09-02', 4, 'swelling', 'Bilkis N.', 'My leg swelling improved after she adjusted my medicines. The chamber gets busy after 8.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Reviews: Dr. Kamrul Ahsan
insert into public.reviews (id, doctor_id, date, stars, reason, author, text) values
  ('kamrul-ahsan-1', 'kamrul-ahsan', '2026-11-24', 5, 'swelling', 'Tariq A.', 'Swollen ankles and high blood pressure. He saw me at 7 PM after office, explained my urine report slowly, and the fee was reasonable.'),
  ('kamrul-ahsan-2', 'kamrul-ahsan', '2026-11-13', 4, 'ckd', 'Moushumi D.', 'A newer doctor but very careful. He explained the stage of my kidney disease without hurrying.'),
  ('kamrul-ahsan-3', 'kamrul-ahsan', '2026-11-03', 5, 'kidneyCheck', 'Rafiq S.', 'My creatinine was 1.6 on an office check-up. He repeated the tests and explained everything simply.'),
  ('kamrul-ahsan-4', 'kamrul-ahsan', '2026-10-22', 5, 'swelling', 'Hasina B.', 'Puffy eyes and foamy urine. He listened to the whole story before writing anything.'),
  ('kamrul-ahsan-5', 'kamrul-ahsan', '2026-10-11', 4, null, 'Nayeem R.', 'A low fee for a kidney specialist and no rush. The building is a bit hard to find in Tejgaon.'),
  ('kamrul-ahsan-6', 'kamrul-ahsan', '2026-09-29', 5, 'ckd', 'Firoza K.', 'He called me when my test results came in. No other doctor has ever done that.'),
  ('kamrul-ahsan-7', 'kamrul-ahsan', '2026-09-18', 4, 'kidneyStones', 'Saiful I.', 'Good advice on water and food for kidney stones.'),
  ('kamrul-ahsan-8', 'kamrul-ahsan', '2026-09-05', 4, 'swelling', 'Mitu C.', 'He helped my father''s leg swelling and explained the reports in Bangla.')
on conflict (id) do update set doctor_id = excluded.doctor_id, date = excluded.date, stars = excluded.stars, reason = excluded.reason, author = excluded.author, text = excluded.text;

-- Map positions (added 27 Nov for the map view). Made-up chamber spots in each doctor's real area,
-- placed so the straight-line distance from the sample "you are here" spot in Mohakhali
-- (latitude 23.7795, longitude 90.4010) fits the distance on their card (roads are a bit longer).
update public.doctors as d set latitude = p.latitude, longitude = p.longitude
from (values
  ('nusrat-jahan', 23.7900, 90.4030),        -- Banani
  ('tanvir-chowdhury', 23.7810, 90.4180),    -- Gulshan 1
  ('arif-hossain', 23.7830, 90.4065),        -- Mohakhali, Wireless Gate
  ('farhana-rahman', 23.7600, 90.4080),      -- south Mohakhali, towards Tejgaon
  ('sabrina-islam', 23.7735, 90.4160),       -- Niketan
  ('mahmudul-hasan', 23.7555, 90.3745),      -- Dhanmondi Road 27
  ('sharmin-akter', 23.7500, 90.3720),       -- Dhanmondi, Satmasjid Road
  ('kazi-rafiqul-islam', 23.8069, 90.3687),  -- Mirpur 10
  ('tahmina-sultana', 23.7925, 90.4040),     -- Banani
  ('rezwan-karim', 23.7640, 90.4100),        -- Tejgaon
  ('nabila-haque', 23.7835, 90.3960),        -- Mohakhali DOHS
  ('shafiqul-alam', 23.7950, 90.4140),       -- Gulshan 2
  ('rokeya-begum', 23.7800, 90.4265),        -- Middle Badda
  ('imtiaz-hossain', 23.7530, 90.3850),      -- Farmgate, Green Road
  ('anisur-rahman', 23.7870, 90.3945),       -- Mohakhali, near Amtoli
  ('farzana-yasmin', 23.7945, 90.4045),      -- Banani Road 27
  ('kamrul-ahsan', 23.7600, 90.3985)         -- Tejgaon Industrial Area
) as p(id, latitude, longitude)
where d.id = p.id;
