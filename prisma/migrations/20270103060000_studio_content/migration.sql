BEGIN;

-- Materialize the exact bilingual snapshot already used for reset history.
-- Keep existing overrides, versions, permissions and history intact.
CREATE TABLE studio_text_defaults (
  name text PRIMARY KEY,
  value text NOT NULL CHECK (btrim(value) <> ''),
  value_en text NOT NULL CHECK (btrim(value_en) <> '')
);

INSERT INTO studio_text_defaults (name, value, value_en)
SELECT name, studio_text_default(name)->>'value', studio_text_default(name)->>'value_en'
FROM unnest(ARRAY[
  'title', 'accent', 'intro', 'book', 'see-prices',
  'nav-prices', 'nav-gallery', 'nav-about', 'nav-contacts', 'call-cat',
  'call-dog', 'dog-hello', 'dog-one', 'dog-two', 'dog-three',
  'cat-hello', 'cat-one', 'cat-two', 'cat-three', 'prices-title',
  'prices-intro', 'who', 'dog', 'cat', 'breed',
  'search', 'general', 'no-match', 'choose-suggestion', 'try-again',
  'missing', 'link-gallery', 'weight', 'all-weights', 'options',
  'no-prices', 'rates-note', 'gallery-title', 'dogs', 'cats',
  'choose-breed', 'pick-photos', 'before', 'after', 'slide',
  'example-text', 'no-photos', 'back-prices', 'same-breed', 'booking-brand',
  'booking-title', 'booking-note', 'ask-title', 'ask-note', 'selection',
  'copy-selection', 'booking-link', 'telegram', 'booking-warning', 'visit-title',
  'visit', 'faq-start', 'faq-end', 'question-one', 'answer-one',
  'question-two', 'answer-two', 'question-three', 'answer-three', 'question-four',
  'answer-four', 'tagline', 'welcome', 'address', 'hours',
  'contact-title', 'staff', 'top'
]) AS keys(name);

CREATE OR REPLACE FUNCTION studio_text_default(key_name text) RETURNS jsonb
LANGUAGE sql STABLE STRICT AS $body$
  SELECT jsonb_build_object('value', value, 'value_en', value_en)
  FROM studio_text_defaults WHERE name = key_name
$body$;

COMMIT;
