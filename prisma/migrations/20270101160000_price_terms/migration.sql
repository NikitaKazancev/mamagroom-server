BEGIN;
SET LOCAL lock_timeout = '5s';

-- Keep the previous fields readable during the rolling update.
ALTER TABLE prices
  ADD COLUMN price_from boolean NOT NULL DEFAULT false,
  ADD COLUMN billing_minutes integer,
  ADD COLUMN max_weight double precision,
  ADD CONSTRAINT price_billing CHECK (billing_minutes > 0),
  ADD CONSTRAINT price_weight_range CHECK (
    max_weight > COALESCE(weight, 0) AND max_weight < 'Infinity'::float8
  );
UPDATE prices SET price_from = true WHERE "maxPrice" IS NOT NULL;
DROP INDEX price_dimensions_key;
CREATE UNIQUE INDEX price_dimensions_key
  ON prices (breed_id, procedure_id, weight, max_weight, time) NULLS NOT DISTINCT;
COMMIT;
