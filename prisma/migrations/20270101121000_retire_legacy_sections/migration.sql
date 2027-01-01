-- Retire only the six sections removed from both the website and the dashboard.
-- Abort rather than discard any non-demo content added after the inventory.
BEGIN;
LOCK TABLE header_navbar_links, main_slider, masters, reviews, vacancies, "values" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT id FROM header_navbar_links WHERE id NOT LIKE 'demo-%'
    UNION ALL SELECT id FROM main_slider WHERE id NOT LIKE 'demo-%'
    UNION ALL SELECT id FROM masters WHERE id NOT LIKE 'demo-%'
    UNION ALL SELECT id FROM reviews WHERE id NOT LIKE 'demo-%'
    UNION ALL SELECT id FROM vacancies WHERE id NOT LIKE 'demo-%'
    UNION ALL SELECT id FROM "values" WHERE id NOT LIKE 'demo-%'
  ) THEN RAISE EXCEPTION 'Non-demo legacy content requires review'; END IF;
END $$;
DROP TABLE header_navbar_links, main_slider, masters, reviews, vacancies, "values";

ALTER TABLE users DROP CONSTRAINT users_role_entries, DROP CONSTRAINT users_admin_role,
  ALTER COLUMN roles DROP DEFAULT;
ALTER TYPE roles RENAME TO retired_roles;
CREATE TYPE roles AS ENUM (
  'fullAccess', 'deleteMarkedForDeletion', 'userGet', 'userPost', 'userPut', 'userDelete',
  'breedPost', 'breedPut', 'breedDelete', 'constantPost', 'constantPut', 'constantDelete',
  'pricePost', 'pricePut', 'priceDelete', 'procedurePost', 'procedurePut', 'procedureDelete', 'filePostPut'
);
CREATE FUNCTION pg_temp.keep_active_roles(previous retired_roles[]) RETURNS roles[]
LANGUAGE SQL AS $$
 SELECT ARRAY(SELECT item::text::roles FROM unnest(previous) WITH ORDINALITY AS t(item, ord)
 WHERE item::text = ANY(enum_range(NULL::roles)::text[]) ORDER BY ord)
$$;
ALTER TABLE users ALTER COLUMN roles TYPE roles[] USING pg_temp.keep_active_roles(roles);
DROP FUNCTION pg_temp.keep_active_roles(retired_roles[]);
DROP TYPE retired_roles;
ALTER TABLE users ALTER COLUMN roles SET DEFAULT ARRAY[]::roles[],
 ADD CONSTRAINT users_role_entries CHECK (array_position(roles, NULL) IS NULL),
 ADD CONSTRAINT users_admin_role CHECK (NOT ('fullAccess' = ANY(roles)) OR cardinality(roles) = 1);
COMMIT;
