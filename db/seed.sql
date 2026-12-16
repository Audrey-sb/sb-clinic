-- Fictional seed data for Parkside Dental. Idempotent: re-running adds nothing.
-- Names, bios, services and prices are copies of the site content:
--   services/prices: app/services/page.tsx
--   dentists:        components/TeamSection.tsx
--   hours:           app/page.tsx (also lib/prompts/receptionist.ts, lib/booking.ts)

INSERT INTO services (name, description, duration_minutes, price_cents) VALUES
  ('General Dentistry', 'Checkups, cleaning and prevention.', 30, 9000),
  ('Cosmetic Dentistry', 'Whitening and smile makeovers.', 60, 35000),
  ('Restorative Dentistry', 'Fillings, crowns and repairs.', 45, 18000)
ON CONFLICT (name) DO NOTHING;

INSERT INTO dentists (name, role, bio) VALUES
  ('Dr. Amelia Hart', 'Principal Dentist',
   'Amelia leads our General Dentistry service and loves helping families feel relaxed at every checkup. She keeps appointments unhurried and explanations simple.'),
  ('Dr. Rohan Patel', 'Cosmetic Dentist',
   'Rohan looks after our Cosmetic Dentistry patients, from whitening to smile makeovers. He takes time to listen to what you''d like your smile to look like.'),
  ('Dr. Mei Tanaka', 'Restorative Dentist',
   'Mei handles our Restorative Dentistry, including fillings, crowns and repairs. She takes a gentle, calm approach to every visit.')
ON CONFLICT (name) DO NOTHING;

-- General: all three. Cosmetic: Patel and Hart. Restorative: Tanaka and Hart.
INSERT INTO dentist_services (dentist_id, service_id)
SELECT d.id, s.id
FROM (VALUES
  ('Dr. Amelia Hart', 'General Dentistry'),
  ('Dr. Amelia Hart', 'Cosmetic Dentistry'),
  ('Dr. Amelia Hart', 'Restorative Dentistry'),
  ('Dr. Rohan Patel', 'General Dentistry'),
  ('Dr. Rohan Patel', 'Cosmetic Dentistry'),
  ('Dr. Mei Tanaka', 'General Dentistry'),
  ('Dr. Mei Tanaka', 'Restorative Dentistry')
) AS m (dentist_name, service_name)
JOIN dentists d ON d.name = m.dentist_name
JOIN services s ON s.name = m.service_name
ON CONFLICT DO NOTHING;

-- Monday to Friday 9:00-18:00, Saturday 10:00-16:00, Sunday closed (no row).
INSERT INTO opening_hours (weekday, open_time, close_time) VALUES
  (1, '09:00', '18:00'),
  (2, '09:00', '18:00'),
  (3, '09:00', '18:00'),
  (4, '09:00', '18:00'),
  (5, '09:00', '18:00'),
  (6, '10:00', '16:00')
ON CONFLICT (weekday) DO NOTHING;
