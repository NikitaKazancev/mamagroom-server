BEGIN;

ALTER TABLE catalog_breeds
  ADD COLUMN general_order integer CHECK (general_order > 0),
  ADD COLUMN preferred boolean NOT NULL DEFAULT false;

-- Carry forward the order and initial choices of the existing catalog.
UPDATE catalog_breeds AS b
SET general_order = choices.position
FROM (VALUES ('mg-ru-12999962', 1), ('mg-ru-11795366', 2), ('mg-ru-5408617', 3)) AS choices(id, position)
WHERE b.id = choices.id;

UPDATE catalog_breeds SET preferred = true WHERE id IN ('demo-ru-smallDog', 'demo-ru-cat');

COMMIT;
