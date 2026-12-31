ALTER TABLE "breeds"
  ADD COLUMN "before_image" TEXT,
  ADD COLUMN "after_image" TEXT,
  ADD COLUMN "work_title" TEXT,
  ADD COLUMN "work_text" TEXT,
  ADD CONSTRAINT "breed_work_complete" CHECK (
    num_nonnulls(before_image, after_image, work_title, work_text) IN (0, 4)
    AND (before_image IS NULL OR (before_image <> after_image AND
      before_image ~ '^[0-9a-f-]{36}[.]webp$' AND after_image ~ '^[0-9a-f-]{36}[.]webp$'
      AND length(trim(work_title)) BETWEEN 1 AND 120 AND length(trim(work_text)) BETWEEN 1 AND 1200))
  );
