-- D-039: the professor who created an assignment excludes a sent peer review from the grade,
-- once, with a reason the team sees.
ALTER TABLE "reviews" ADD COLUMN "excluded_at" TIMESTAMPTZ,
ADD COLUMN "excluded_by_id" UUID,
ADD COLUMN "exclusion_reason" TEXT;

ALTER TABLE "reviews" ADD CONSTRAINT "reviews_excluded_by_id_fkey" FOREIGN KEY ("excluded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PATTERN-011: every foreign key has an index starting with its columns.
CREATE INDEX "reviews_excluded_by_id_idx" ON "reviews"("excluded_by_id");

-- All three or none, with a reason of at least 20 characters after trimming.
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_exclusion_reason_length" CHECK (
  ("excluded_at" IS NULL AND "excluded_by_id" IS NULL AND "exclusion_reason" IS NULL)
  OR ("excluded_at" IS NOT NULL AND "excluded_by_id" IS NOT NULL AND char_length(btrim("exclusion_reason")) >= 20)
);

-- D-023: a sent review never changes, except for its exclusion (D-039), checked below.
CREATE OR REPLACE FUNCTION "reviews_guard_update"() RETURNS TRIGGER AS $$
BEGIN
  IF OLD."status" = 'SUBMITTED'
     AND (to_jsonb(NEW) - 'excluded_at' - 'excluded_by_id' - 'exclusion_reason')
       IS DISTINCT FROM (to_jsonb(OLD) - 'excluded_at' - 'excluded_by_id' - 'exclusion_reason') THEN
    RAISE EXCEPTION 'review is already sent';
  END IF;
  IF OLD."status" <> 'SUBMITTED' AND NEW."status" = 'SUBMITTED' AND (
    SELECT count(*)
    FROM "submissions" s
    JOIN "assignments" a ON a."id" = s."assignment_id"
    JOIN "rubric_criteria" c ON c."rubric_id" = a."rubric_id"
    WHERE s."id" = NEW."submission_id"
  ) <> (SELECT count(*) FROM "review_scores" WHERE "review_id" = NEW."id") THEN
    RAISE EXCEPTION 'review is incomplete';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- D-039: an exclusion is written once, only on a sent review that is not a calibration, only by
-- the professor who created the assignment, and never changed or cleared afterwards.
CREATE FUNCTION "reviews_guard_exclusion"() RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."excluded_at" IS NOT NULL
     AND (NEW."excluded_at", NEW."excluded_by_id", NEW."exclusion_reason")
       IS DISTINCT FROM (OLD."excluded_at", OLD."excluded_by_id", OLD."exclusion_reason") THEN
    RAISE EXCEPTION 'review is already excluded' USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW."excluded_at" IS NOT NULL OR NEW."excluded_by_id" IS NOT NULL OR NEW."exclusion_reason" IS NOT NULL)
     AND (TG_OP = 'INSERT' OR OLD."excluded_at" IS NULL) THEN
    IF TG_OP = 'INSERT' OR OLD."status" <> 'SUBMITTED' OR NEW."is_calibration" THEN
      RAISE EXCEPTION 'review exclusion needs a sent peer review' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW."excluded_by_id" IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "submissions" s
      JOIN "assignments" a ON a."id" = s."assignment_id"
      WHERE s."id" = NEW."submission_id" AND a."created_by_id" = NEW."excluded_by_id"
    ) THEN
      RAISE EXCEPTION 'review is excluded only by the assignment''s professor' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER "reviews_guard_exclusion"
  BEFORE INSERT OR UPDATE ON "reviews"
  FOR EACH ROW EXECUTE FUNCTION "reviews_guard_exclusion"();
