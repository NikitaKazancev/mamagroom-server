BEGIN;

ALTER TABLE catalog_prices ADD COLUMN booking_url TEXT
  CONSTRAINT price_booking_url CHECK (booking_url ~ '^https://dkd[.]su/544725/s/[1-9][0-9]{0,18}$');

-- Import the legacy mapping once. A cleared link must stay empty on subsequent edits.
UPDATE catalog_prices
SET booking_url = 'https://dkd.su/544725/s/' || split_part(id, '-', 3)
WHERE id ~ '^dikidi-ru-[1-9][0-9]{0,18}$';

COMMIT;
