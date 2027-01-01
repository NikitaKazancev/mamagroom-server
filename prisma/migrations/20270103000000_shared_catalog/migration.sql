-- These are the known DIKIDI and seed pairs only. Fail closed on any
-- independent record or divergent shared field, including hidden rows.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE breeds, procedures, prices, constants IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM breeds r
    LEFT JOIN breeds e ON e.id = regexp_replace(r.id, '^([^-]+)-(ru|en)-', '\1-' ||
      CASE WHEN r.id ~ '^[^-]+-ru-' THEN 'en-' ELSE 'ru-' END)
    WHERE r.id !~ '^(demo|mg|dikidi)-(ru|en)-' OR e.id IS NULL
      OR r.is_deleted <> e.is_deleted
      OR split_part(r.id, '-', 2) <> r.language
      OR (r.type, r.before_image, r.after_image)
        IS DISTINCT FROM (e.type, e.before_image, e.after_image)
  ) THEN RAISE EXCEPTION 'Unpaired or conflicting breeds. Reconcile before migration.'; END IF;
  IF EXISTS (
    SELECT 1 FROM procedures r
    LEFT JOIN procedures e ON e.id = regexp_replace(r.id, '^([^-]+)-(ru|en)-', '\1-' ||
      CASE WHEN r.id ~ '^[^-]+-ru-' THEN 'en-' ELSE 'ru-' END)
    WHERE r.id !~ '^(demo|mg|dikidi)-(ru|en)-' OR e.id IS NULL
      OR r.is_deleted <> e.is_deleted
      OR split_part(r.id, '-', 2) <> r.language
  ) THEN RAISE EXCEPTION 'Unpaired or conflicting procedures. Reconcile before migration.'; END IF;
  IF EXISTS (
    SELECT 1 FROM prices r
    LEFT JOIN prices e ON e.id = regexp_replace(r.id, '^([^-]+)-(ru|en)-', '\1-' ||
      CASE WHEN r.id ~ '^[^-]+-ru-' THEN 'en-' ELSE 'ru-' END)
    WHERE r.id !~ '^(demo|mg|dikidi)-(ru|en)-' OR e.id IS NULL
      OR r.is_deleted <> e.is_deleted
      OR (r.id ~ '^[^-]+-ru-') IS DISTINCT FROM (r.breed_id ~ '^[^-]+-ru-')
      OR (r.id ~ '^[^-]+-ru-') IS DISTINCT FROM (r.procedure_id ~ '^[^-]+-ru-')
      OR replace(r.breed_id,'-en-','-ru-') <> replace(e.breed_id,'-en-','-ru-')
      OR replace(r.procedure_id,'-en-','-ru-') <> replace(e.procedure_id,'-en-','-ru-')
      OR (r.price, r."maxPrice", r.price_from, r.billing_minutes, r.weight, r.max_weight, r.time)
        IS DISTINCT FROM (e.price, e."maxPrice", e.price_from, e.billing_minutes, e.weight, e.max_weight, e.time)
  ) THEN RAISE EXCEPTION 'Unpaired or conflicting prices. Reconcile before migration.'; END IF;
  IF EXISTS (
    SELECT 1 FROM constants GROUP BY type, name
    HAVING count(*) <> 2 OR (type = 'reviews' AND name <> 'title' AND count(DISTINCT value) <> 1)
  ) THEN RAISE EXCEPTION 'Unpaired or conflicting constants'; END IF;
END $$;

ALTER TABLE breeds ADD COLUMN name_en text, ADD COLUMN work_title_en text, ADD COLUMN work_text_en text;
ALTER TABLE procedures ADD COLUMN name_en text, ADD COLUMN description_en text;
ALTER TABLE prices ADD COLUMN description_en text;
ALTER TABLE constants ADD COLUMN value_en text;

UPDATE breeds r SET name_en = e.name, work_title_en = e.work_title, work_text_en = e.work_text,
    created_at = least(r.created_at,e.created_at), updated_at = clock_timestamp()
FROM breeds e WHERE r.id ~ '^[^-]+-ru-' AND e.id = replace(r.id, '-ru-', '-en-');
UPDATE procedures r SET name_en = e.name, description_en = e.description,
    created_at = least(r.created_at,e.created_at), updated_at = clock_timestamp()
FROM procedures e WHERE r.id ~ '^[^-]+-ru-' AND e.id = replace(r.id, '-ru-', '-en-');
UPDATE prices r SET description_en = e.description,
    created_at = least(r.created_at,e.created_at), updated_at = clock_timestamp()
FROM prices e WHERE r.id ~ '^[^-]+-ru-' AND e.id = replace(r.id, '-ru-', '-en-');
UPDATE constants r SET value_en = CASE WHEN r.type <> 'reviews' OR r.name = 'title' THEN e.value END,
    created_at = least(r.created_at,e.created_at), updated_at = clock_timestamp()
FROM constants e WHERE r.language = 'ru' AND e.language = 'en' AND r.type = e.type AND r.name = e.name;
DELETE FROM prices WHERE id ~ '^[^-]+-en-';
DELETE FROM breeds WHERE language = 'en';
DELETE FROM procedures WHERE language = 'en';
DELETE FROM constants WHERE language = 'en';

ALTER TABLE breeds DROP COLUMN language, ALTER COLUMN name_en SET NOT NULL,
  ADD CONSTRAINT breeds_english CHECK (name_en ~ '[^[:space:]]');
CREATE UNIQUE INDEX catalog_breeds_name_key ON breeds(name);
CREATE UNIQUE INDEX catalog_breeds_name_en_key ON breeds(name_en);
ALTER TABLE procedures DROP COLUMN language, ALTER COLUMN name_en SET NOT NULL,
  ADD CONSTRAINT procedures_english CHECK (name_en ~ '[^[:space:]]');
CREATE UNIQUE INDEX catalog_procedures_name_key ON procedures(name);
CREATE UNIQUE INDEX catalog_procedures_name_en_key ON procedures(name_en);
ALTER TABLE breeds ADD CONSTRAINT breed_work_english CHECK (
  (before_image IS NULL AND work_title_en IS NULL AND work_text_en IS NULL)
  OR (before_image IS NOT NULL AND work_title_en IS NOT NULL AND work_text_en IS NOT NULL
      AND length(trim(work_title_en)) BETWEEN 1 AND 120 AND length(trim(work_text_en)) BETWEEN 1 AND 1200)
);
ALTER TABLE constants DROP COLUMN language, ADD PRIMARY KEY (type, name),
  ADD CONSTRAINT constant_english CHECK (
    CASE WHEN type = 'reviews' AND name <> 'title' THEN value_en IS NULL
    ELSE value_en IS NOT NULL AND value_en ~ '[^[:space:]]' END
  );

ALTER TABLE breeds RENAME TO catalog_breeds;
ALTER TABLE catalog_breeds RENAME CONSTRAINT breeds_pkey TO catalog_breeds_pkey;
ALTER TABLE procedures RENAME TO catalog_procedures;
ALTER TABLE catalog_procedures RENAME CONSTRAINT procedures_pkey TO catalog_procedures_pkey;
ALTER TABLE prices RENAME TO catalog_prices;
ALTER TABLE catalog_prices RENAME CONSTRAINT prices_pkey TO catalog_prices_pkey;
ALTER TABLE constants RENAME TO catalog_constants;
ALTER TABLE catalog_constants RENAME CONSTRAINT constants_pkey TO catalog_constants_pkey;
ALTER TABLE catalog_prices RENAME CONSTRAINT prices_breed_id_fkey TO catalog_prices_breed_id_fkey;
ALTER TABLE catalog_prices RENAME CONSTRAINT prices_procedure_id_fkey TO catalog_prices_procedure_id_fkey;
ALTER INDEX prices_procedure_id_idx RENAME TO catalog_prices_procedure_id_idx;

-- Read-only compatibility while the previous API pods drain. No duplicate storage.
CREATE FUNCTION legacy_en_id(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
 SELECT CASE WHEN $1 ~ '^[^-]+-ru-' THEN replace($1,'-ru-','-en-') ELSE 'en-' || $1 END
$$;
CREATE VIEW breeds AS
 SELECT id, name, type, 'ru'::text AS language, created_at, updated_at, is_deleted, before_image, after_image, work_title, work_text FROM catalog_breeds
 UNION ALL
 SELECT legacy_en_id(id), name_en, type, 'en', created_at, updated_at, is_deleted, before_image, after_image, work_title_en, work_text_en FROM catalog_breeds;
CREATE VIEW procedures AS
 SELECT id, name, description, 'ru'::text AS language, created_at, updated_at, is_deleted FROM catalog_procedures
 UNION ALL
 SELECT legacy_en_id(id), name_en, description_en, 'en', created_at, updated_at, is_deleted FROM catalog_procedures;
CREATE VIEW prices AS
 SELECT breed_id, procedure_id, weight, time, price, created_at, updated_at, is_deleted, id, description, "maxPrice", price_from, billing_minutes, max_weight FROM catalog_prices
 UNION ALL
 SELECT legacy_en_id(breed_id), legacy_en_id(procedure_id), weight, time, price, created_at, updated_at, is_deleted, legacy_en_id(id), description_en, "maxPrice", price_from, billing_minutes, max_weight FROM catalog_prices;
CREATE VIEW constants AS
 SELECT 'ru'::text AS language, type, name, value, created_at, updated_at FROM catalog_constants
 UNION ALL
 SELECT 'en', type, name, coalesce(value_en,value), created_at, updated_at FROM catalog_constants;
COMMIT;
