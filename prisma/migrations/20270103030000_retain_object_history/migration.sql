BEGIN;

-- Snapshot of the public copy in mamagroom-client 6833704. A studio row
-- overrides a text already present on the site, even on its first save.
-- Replace the function in a new migration if the published defaults change.
CREATE FUNCTION studio_text_default(key_name text) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT AS $body$
  SELECT $copy$
  {
    "book": {"value":"Записаться","value_en":"Book now"},
    "see-prices": {"value":"Узнать цену","value_en":"See prices"},
    "nav-prices": {"value":"Услуги и цены","value_en":"Services & prices"},
    "nav-gallery": {"value":"До и после","value_en":"Before & after"},
    "nav-about": {"value":"О салоне","value_en":"Our salon"},
    "nav-contacts": {"value":"Контакты","value_en":"Contact"},
    "call-cat": {"value":"Позвать котика","value_en":"Call the cat"},
    "call-dog": {"value":"Позвать пёсика","value_en":"Call the dog"},
    "dog-hello": {"value":"Погладь меня!","value_en":"Pet me!"},
    "dog-one": {"value":"Гав! Ещё!","value_en":"Woof!"},
    "dog-two": {"value":"Вот тут, да!","value_en":"Right there!"},
    "dog-three": {"value":"Люблю тебя!","value_en":"Love you!"},
    "cat-hello": {"value":"Почеши ушко!","value_en":"My ears!"},
    "cat-one": {"value":"Мур-р-р!","value_en":"Purr!"},
    "cat-two": {"value":"Ещё чуть-чуть!","value_en":"Just there!"},
    "cat-three": {"value":"Мяу!","value_en":"Meow!"},
    "prices-title": {"value":"Услуги и цены","value_en":"Services & prices"},
    "prices-intro": {"value":"Выберите породу, чтобы увидеть цены и фото до и после ухода.","value_en":"Choose a breed to see prices and before and after photos."},
    "who": {"value":"Кто у вас?","value_en":"Who’s visiting?"},
    "dog": {"value":"Собака","value_en":"Dog"},
    "cat": {"value":"Кошка","value_en":"Cat"},
    "breed": {"value":"Порода","value_en":"Breed"},
    "search": {"value":"Начните вводить","value_en":"Search breeds"},
    "general": {"value":"Общие варианты","value_en":"General options"},
    "no-match": {"value":"Такой породы пока нет в списке.","value_en":"No matching breeds."},
    "choose-suggestion": {"value":"Выберите породу из подсказок, чтобы увидеть цены.","value_en":"Choose a breed to see prices."},
    "try-again": {"value":"Попробуйте другое название или уточните цену в салоне.","value_en":"Try another name or ask us for a quote."},
    "missing": {"value":"Не нашли породу?","value_en":"Breed missing?"},
    "link-gallery": {"value":"До и после ↓","value_en":"Before & after ↓"},
    "weight": {"value":"Вес питомца","value_en":"Pet weight"},
    "all-weights": {"value":"Все варианты","value_en":"All options"},
    "options": {"value":"Варианты","value_en":"Options"},
    "no-prices": {"value":"Стоимость уточняйте в салоне.","value_en":"Please ask us for a quote."},
    "rates-note": {"value":"Указано минимальное время визита. Точную стоимость уточнит мастер перед началом ухода.","value_en":"Times shown are minimum visit lengths. Your groomer will confirm the cost before starting."},
    "gallery-title": {"value":"До и после","value_en":"Before & after"},
    "dogs": {"value":"Собаки","value_en":"Dogs"},
    "cats": {"value":"Кошки","value_en":"Cats"},
    "choose-breed": {"value":"Выберите породу","value_en":"Choose a breed"},
    "pick-photos": {"value":"Для сравнения выберите породу с фотографиями.","value_en":"Select a breed with photos to compare."},
    "before": {"value":"До","value_en":"Before"},
    "after": {"value":"После","value_en":"After"},
    "slide": {"value":"Подвигайте ползунок, чтобы сравнить фото","value_en":"Drag to compare the photos"},
    "example-note": {"value":"Визуализация возможного результата. Двигайте ползунок для сравнения.","value_en":"Illustrative grooming example. Drag the slider to compare."},
    "example-text": {"value":"Подберём уход с учётом состояния шерсти и ваших пожеланий.","value_en":"We’ll tailor the groom to your pet’s coat and your preferences."},
    "no-photos": {"value":"Фото этой породы пока нет","value_en":"No photos of this breed yet"},
    "back-prices": {"value":"К ценам","value_en":"See prices"},
    "same-breed": {"value":"В прайсе выбрана та же порода.","value_en":"The price list uses the same breed."},
    "booking-brand": {"value":"МамагруМ · Мытищи","value_en":"MamagrooM · Mytishchi"},
    "booking-title": {"value":"Записаться","value_en":"Book a visit"},
    "booking-note": {"value":"В форме записи выберите услугу и удобное время или напишите нам в Telegram.","value_en":"Choose a service and time in the booking form or message us on Telegram."},
    "ask-title": {"value":"Уточнить цену","value_en":"Ask for a quote"},
    "ask-note": {"value":"Напишите нам породу или пришлите фото питомца. Расскажите, какой уход нужен, и мы поможем сориентироваться в цене.","value_en":"Send us a photo or the name of the breed and tell us what care you need."},
    "selection": {"value":"Ваш выбор","value_en":"Your choice"},
    "copy-selection": {"value":"Скопировать для сообщения","value_en":"Copy for a message"},
    "booking-link": {"value":"Перейти к записи","value_en":"Continue to booking"},
    "telegram": {"value":"Спросить в Telegram","value_en":"Ask on Telegram"},
    "booking-warning": {"value":"Услуга уже выбрана. Осталось выбрать время и подтвердить запись.","value_en":"Your service is selected. Pick a time and confirm your booking."},
    "faq-start": {"value":"Первый раз","value_en":"Your first"},
    "faq-end": {"value":"у нас?","value_en":"visit?"},
    "tagline": {"value":"Груминг-салон для собак и кошек","value_en":"Grooming for dogs and cats"},
    "welcome": {"value":"Ждём вас","value_en":"Visit us"},
    "contact-title": {"value":"Связаться с нами","value_en":"Get in touch"},
    "staff": {"value":"Сотрудникам","value_en":"Staff"},
    "top": {"value":"Наверх ↑","value_en":"Back to top ↑"},
    "title": {"value":"Груминг","value_en":"Grooming"},
    "accent": {"value":"с любовью","value_en":"with love"},
    "intro": {"value":"Стрижём собак, вычёсываем кошек\nи приучаем щенков к уходу за шерстью.","value_en":"Haircuts for dogs, brushing for cats\nand gentle first visits for puppies."},
    "visit-title": {"value":"Как проходит визит","value_en":"Your visit"},
    "visit": {"value":"Покажите мастеру фото стрижки, которая вам нравится. Или просто расскажите, что хочется поменять. Например, оставить длинные ушки, а шерсть на лапах убрать покороче.\n\nПеред началом вместе посмотрим, в каком состоянии шерсть, выберем уход и договоримся о цене. Если питомец волнуется, дадим ему время освоиться.\n\nКогда заберёте любимца, покажем, как ухаживать за шерстью дома.","value_en":"Bring a photo of a style you like, or just tell us what you have in mind. Perhaps you would like to keep the ears long and trim the paws a little shorter.\n\nWe’ll check your pet’s coat together, choose the care routine and agree on the price before we start. If your pet feels nervous, we’ll give them time to settle in.\n\nWhen you come to pick them up, we’ll show you how to care for their coat at home."},
    "address": {"value":"Мытищи, Новомытищинский пр-т, 41к1","value_en":"41 bldg 1, Novomytishchinsky Ave, Mytishchi"},
    "hours": {"value":"Вт – Вс, 10:00 – 21:00","value_en":"Tue – Sun, 10:00 – 21:00"},
    "question-one": {"value":"Как подготовиться к визиту?","value_en":"What should I bring?"},
    "answer-one": {"value":"Возьмите любимое лакомство и фото желаемой стрижки. Перед визитом с собакой запланируйте небольшую прогулку. Для кошки подойдёт привычная переноска.","value_en":"Bring a favourite treat and a picture of the haircut you like. Take your dog for a short walk before the visit. For cats, bring a familiar carrier."},
    "question-two": {"value":"Что делать, если питомец волнуется?","value_en":"What if my pet is nervous?"},
    "answer-two": {"value":"Расскажите об этом при записи. Уточните, что беспокоит питомца и что обычно помогает ему расслабиться. Так мы сможем заранее обсудить план знакомства.","value_en":"Tell us when booking. Let us know what worries them and what usually helps them relax so we can plan the introduction."},
    "question-three": {"value":"Сколько времени займёт груминг?","value_en":"How long will it take?"},
    "answer-three": {"value":"Время указано для каждого варианта в разделе услуг. Плотная шерсть, колтуны и перерывы могут увеличить длительность визита.","value_en":"Each option lists the expected time. A thick coat, tangles or breaks can make a visit longer."},
    "question-four": {"value":"Что означает «от» в прайсе?","value_en":"What does “from” mean in the price list?"},
    "answer-four": {"value":"Это минимальная цена. Стоимость зависит от мастера и состояния шерсти. Если указана ставка за час или другой период, итог зависит от времени работы. Обсудим его до начала ухода.","value_en":"This is the minimum price. The groomer and coat condition can affect the cost. For timed rates, the total depends on the time spent. We will discuss it with you before grooming."}
  }$copy$::jsonb -> key_name
$body$;

-- Compare actual displayed translations. This also handles a reset to defaults.
CREATE FUNCTION studio_text_changes(previous jsonb, latest jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $body$
  SELECT coalesce(jsonb_object_agg(field, jsonb_build_object(
    'before', previous->field, 'after', latest->field
  )), '{}'::jsonb)
  FROM unnest(ARRAY['value', 'value_en']) AS fields(field)
  WHERE previous->field IS DISTINCT FROM latest->field
$body$;

CREATE OR REPLACE FUNCTION record_object_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  kind text := TG_ARGV[0];
  actor jsonb := nullif(current_setting('mamagroom.actor', true), '')::jsonb;
  previous jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
  latest jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) ELSE previous END;
  key_id text := CASE WHEN kind = 'constant' THEN (latest->>'type') || '/' || (latest->>'name') ELSE latest->>'id' END;
  title text;
  event text;
  delta jsonb := '{}';
  field text;
  refs text;
BEGIN
  -- Purge has its own aggregate event. Never remove the object's existing history.
  IF TG_OP = 'DELETE' THEN
    IF kind <> 'constant' OR actor IS NULL THEN RETURN OLD; END IF;
    event := 'delete';
    IF previous->>'type' = 'studio' THEN
      delta := studio_text_changes(previous, studio_text_default(previous->>'name'));
    END IF;
  ELSIF TG_OP = 'INSERT' AND kind = 'constant' AND latest->>'type' = 'studio' THEN
    event := 'update';
    delta := studio_text_changes(studio_text_default(latest->>'name'), latest);
    IF delta = '{}'::jsonb THEN RETURN NEW; END IF;
  ELSE
    event := CASE
      WHEN TG_OP = 'INSERT' THEN 'create'
      WHEN previous->'is_deleted' IS DISTINCT FROM latest->'is_deleted'
        THEN CASE WHEN (latest->>'is_deleted')::boolean THEN 'mark' ELSE 'restore' END
      ELSE 'update' END;
    FOREACH field IN ARRAY string_to_array(TG_ARGV[1], ',') LOOP
      IF previous->field IS DISTINCT FROM latest->field
         AND (TG_OP <> 'INSERT' OR latest->field <> 'null'::jsonb) THEN
        delta := delta || jsonb_build_object(field, jsonb_build_object('before', previous->field, 'after', latest->field));
      END IF;
    END LOOP;
    IF kind = 'user' AND TG_OP = 'UPDATE' AND previous->'password' IS DISTINCT FROM latest->'password' THEN
      delta := delta || '{"credential":{"before":null,"after":"Пароль изменён"}}'::jsonb;
    END IF;
    IF delta = '{}'::jsonb AND TG_OP = 'UPDATE' THEN RETURN NEW; END IF;
  END IF;

  IF kind = 'price' THEN
    SELECT b.name || ' · ' || p.name INTO title
      FROM catalog_breeds b, catalog_procedures p
      WHERE b.id = latest->>'breed_id' AND p.id = latest->>'procedure_id';
    title := concat_ws(' · ', title, CASE
      WHEN latest->>'max_weight' IS NOT NULL THEN coalesce((latest->>'weight') || '–', 'до ') || (latest->>'max_weight') || ' кг'
      WHEN latest->>'weight' IS NOT NULL THEN (latest->>'weight') || ' кг' END,
      (latest->>'time') || ' мин');
    -- Resolve the names at the time of reassignment, even if a parent is renamed later.
    FOREACH field IN ARRAY ARRAY['breed_id','procedure_id'] LOOP
      IF delta ? field THEN
        IF field = 'breed_id' THEN
          SELECT name INTO refs FROM catalog_breeds WHERE id = previous->>field;
          SELECT jsonb_set(delta, ARRAY[field,'after'], to_jsonb(name)) INTO delta FROM catalog_breeds WHERE id = latest->>field;
        ELSE
          SELECT name INTO refs FROM catalog_procedures WHERE id = previous->>field;
          SELECT jsonb_set(delta, ARRAY[field,'after'], to_jsonb(name)) INTO delta FROM catalog_procedures WHERE id = latest->>field;
        END IF;
        IF refs IS NOT NULL THEN delta := jsonb_set(delta, ARRAY[field,'before'], to_jsonb(refs)); END IF;
      END IF;
    END LOOP;
  ELSIF kind = 'constant' THEN title := key_id;
  ELSIF kind = 'user' THEN
    title := latest->>'email';
    IF TG_OP = 'INSERT' AND actor->>'source' = 'registration' THEN
      actor := jsonb_build_object('id', key_id, 'label', 'Регистрация · ' || title);
    END IF;
  ELSE title := latest->>'name';
  END IF;
  INSERT INTO change_history(actor_id, actor, entity, object_id, label, action, changes)
  VALUES (actor->>'id', coalesce(actor->>'label','Система'), kind, key_id, coalesce(title,key_id), event, delta);
  RETURN NULL;
END;
$$;

-- Correct past first saves without replacing their author, time, ID or new values.
UPDATE change_history
SET action = 'update',
    changes = studio_text_changes(
      studio_text_default(substr(object_id, 8)),
      jsonb_build_object('value', changes #> '{value,after}', 'value_en', changes #> '{value_en,after}')
    )
WHERE entity = 'constant' AND action = 'create' AND object_id LIKE 'studio/%';

COMMIT;
