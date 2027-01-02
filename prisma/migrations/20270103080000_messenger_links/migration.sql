BEGIN;

-- A blank URL hides the contact. Unlike text overrides, a shared link has no translation.
ALTER TABLE catalog_constants
  DROP CONSTRAINT constant_english,
  DROP CONSTRAINT constants_text,
  ADD CONSTRAINT constant_english CHECK (
    CASE WHEN type = 'messenger' OR (type = 'reviews' AND name <> 'title') THEN value_en IS NULL
    ELSE value_en IS NOT NULL AND value_en ~ '[^[:space:]]' END
  ),
  ADD CONSTRAINT constants_text CHECK (
    CASE WHEN type = 'messenger' THEN
      name IN ('telegram', 'whatsapp', 'max') AND
      (value = '' OR (length(value) <= 2048 AND value ~* '^https://[^[:space:]]+$'))
    ELSE name ~ '[^[:space:]]' AND value ~ '[^[:space:]]' END
  );

INSERT INTO catalog_constants (type, name, value, updated_at) VALUES
  ('messenger', 'telegram', 'https://t.me/mamagroom', CURRENT_TIMESTAMP),
  ('messenger', 'whatsapp', 'https://wa.me/79164842727', CURRENT_TIMESTAMP),
  ('messenger', 'max', '', CURRENT_TIMESTAMP);

INSERT INTO studio_text_defaults (name, value, value_en) VALUES
  ('whatsapp', 'Спросить в WhatsApp', 'Ask on WhatsApp'),
  ('max', 'Спросить в MAX', 'Ask on MAX');

-- Do not advertise one particular channel when a manager can hide it.
UPDATE studio_text_defaults
SET value = 'В форме записи выберите услугу и удобное время.',
    value_en = 'Choose a service and time in the booking form.'
WHERE name = 'booking-note';

COMMIT;
