-- PostgreSQL 15+. Roll back the entire change if any existing row is incompatible.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE prices
  ADD CONSTRAINT price_amounts CHECK (price >= 0 AND "maxPrice" >= price),
  ADD CONSTRAINT price_time CHECK (time > 0 AND time < 'Infinity'::float8),
  ADD CONSTRAINT price_weight CHECK (weight >= 0 AND weight < 'Infinity'::float8);

-- NULL weight denotes a single unrestricted tier, not an arbitrary number of tiers.
CREATE UNIQUE INDEX price_dimensions_key ON prices(breed_id, procedure_id, weight, time) NULLS NOT DISTINCT;
CREATE INDEX prices_procedure_id_idx ON prices(procedure_id);

-- A move may temporarily occupy the same position while siblings are being shifted.
ALTER TABLE header_navbar_links
  ADD CONSTRAINT menu_parent CHECK (parent_link_id <> id),
  ADD CONSTRAINT menu_position CHECK ("order" >= 0),
  ADD CONSTRAINT menu_position_key UNIQUE NULLS NOT DISTINCT (parent_link_id, language, "order")
    DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE main_slider
  ADD CONSTRAINT slide_position CHECK ("order" >= 0),
  ADD CONSTRAINT slide_position_key UNIQUE ("order") DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "values"
  ADD CONSTRAINT value_position CHECK ("order" >= 0),
  ADD CONSTRAINT value_position_key UNIQUE (language, "order") DEFERRABLE INITIALLY DEFERRED;

-- Names in the RU and EN catalogs are independent. People may share a name.
CREATE UNIQUE INDEX breeds_language_name_key ON "breeds"(language, name);
DROP INDEX breeds_name_key;
CREATE UNIQUE INDEX procedures_language_name_key ON "procedures"(language, name);
DROP INDEX procedures_name_key;
CREATE UNIQUE INDEX header_navbar_links_language_name_key ON "header_navbar_links"(language, name);
DROP INDEX header_navbar_links_name_key;
CREATE UNIQUE INDEX vacancies_language_name_key ON "vacancies"(language, name);
DROP INDEX vacancies_name_key;
CREATE UNIQUE INDEX values_language_title_key ON "values"(language, title);
DROP INDEX values_title_key;
CREATE INDEX masters_language_name_idx ON masters(language, name);
DROP INDEX masters_name_key;
CREATE INDEX reviews_date_id_idx ON reviews(date DESC, id);

ALTER TABLE "breeds"
  ADD CONSTRAINT breeds_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT breeds_text CHECK (name ~ '[^[:space:]]');
ALTER TABLE "procedures"
  ADD CONSTRAINT procedures_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT procedures_text CHECK (name ~ '[^[:space:]]');
ALTER TABLE "header_navbar_links"
  ADD CONSTRAINT header_navbar_links_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT header_navbar_links_text CHECK (name ~ '[^[:space:]]');
ALTER TABLE "vacancies"
  ADD CONSTRAINT vacancies_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT vacancies_text CHECK (name ~ '[^[:space:]]');
ALTER TABLE "values"
  ADD CONSTRAINT values_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT values_text CHECK (title ~ '[^[:space:]]' AND description ~ '[^[:space:]]');
ALTER TABLE "masters"
  ADD CONSTRAINT masters_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT masters_text CHECK (name ~ '[^[:space:]]');
ALTER TABLE "constants"
  ADD CONSTRAINT constants_language CHECK (language IN ('ru', 'en')),
  ADD CONSTRAINT constants_text CHECK (name ~ '[^[:space:]]' AND value ~ '[^[:space:]]');
ALTER TABLE "reviews"
  ADD CONSTRAINT reviews_rating CHECK (rating BETWEEN 1 AND 5),
  ADD CONSTRAINT reviews_text CHECK (name ~ '[^[:space:]]' AND description ~ '[^[:space:]]');

-- No role grants are synthesized. A missing list means no permissions.
UPDATE users SET roles = ARRAY[]::roles[] WHERE roles IS NULL;
ALTER TABLE users
  ALTER COLUMN roles SET DEFAULT ARRAY[]::roles[],
  ALTER COLUMN roles SET NOT NULL,
  ADD CONSTRAINT users_role_entries CHECK (array_position(roles, NULL) IS NULL),
  ADD CONSTRAINT users_admin_role CHECK (NOT ('fullAccess' = ANY(roles)) OR cardinality(roles) = 1),
  ADD CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)) AND email <> '');

-- Primary keys already provide these indexes.
DROP INDEX breeds_id_key;
DROP INDEX procedures_id_key;
DROP INDEX header_navbar_links_id_key;
DROP INDEX main_slider_id_key;
DROP INDEX values_id_key;
DROP INDEX reviews_id_key;
COMMIT;
