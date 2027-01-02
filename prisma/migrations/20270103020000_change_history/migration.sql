BEGIN;

CREATE TABLE change_history (
  id BIGSERIAL PRIMARY KEY,
  happened_at TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  actor_id TEXT,
  actor TEXT NOT NULL,
  entity TEXT NOT NULL,
  object_id TEXT NOT NULL,
  label TEXT NOT NULL,
  action TEXT NOT NULL,
  changes JSONB NOT NULL
);
CREATE INDEX change_history_object_idx ON change_history(entity, object_id, id);
CREATE INDEX change_history_time_idx ON change_history(happened_at);

-- Capture committed row changes, including cascaded deletes and non-HTTP writes.
-- The actor is local to the current transaction, not the pooled connection.
CREATE FUNCTION record_object_change() RETURNS trigger LANGUAGE plpgsql AS $$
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
  IF TG_OP = 'DELETE' THEN
    DELETE FROM change_history WHERE entity = kind AND object_id = key_id;
    -- Constants are reset directly, outside the trash workflow. Keep only the reset fact.
    IF kind <> 'constant' OR actor IS NULL THEN RETURN OLD; END IF;
    event := 'delete';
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

CREATE TRIGGER breed_history AFTER INSERT OR UPDATE OR DELETE ON catalog_breeds
  FOR EACH ROW EXECUTE FUNCTION record_object_change('breed','name,name_en,type,before_image,after_image,work_title,work_title_en,work_text,work_text_en,is_deleted');
CREATE TRIGGER procedure_history AFTER INSERT OR UPDATE OR DELETE ON catalog_procedures
  FOR EACH ROW EXECUTE FUNCTION record_object_change('procedure','name,name_en,description,description_en,is_deleted');
CREATE TRIGGER price_history AFTER INSERT OR UPDATE OR DELETE ON catalog_prices
  FOR EACH ROW EXECUTE FUNCTION record_object_change('price','breed_id,procedure_id,weight,max_weight,time,price,price_from,billing_minutes,maxPrice,booking_url,description,description_en,is_deleted');
CREATE TRIGGER constant_history AFTER INSERT OR UPDATE OR DELETE ON catalog_constants
  FOR EACH ROW EXECUTE FUNCTION record_object_change('constant','value,value_en');
CREATE TRIGGER user_history AFTER INSERT OR UPDATE OR DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION record_object_change('user','email,name,roles,is_deleted');

COMMIT;
