-- D-042: the professor who created an assignment overrides a team's grade after the review
-- deadline, with a reason the team sees, or cancels the override (grade null). Rows are only
-- added; the latest one of a submission decides, and the others are its history.
CREATE TABLE "grade_overrides" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "grade" DECIMAL(4,2),
    "reason" TEXT NOT NULL,
    "set_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_overrides_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_overrides_grade_range" CHECK ("grade" IS NULL OR "grade" BETWEEN 1 AND 10),
    CONSTRAINT "grade_overrides_reason_length" CHECK (char_length(btrim("reason")) >= 20)
);

-- PATTERN-011: every foreign key has an index starting with its columns.
CREATE INDEX "grade_overrides_submission_id_created_at_idx" ON "grade_overrides"("submission_id", "created_at");
CREATE INDEX "grade_overrides_set_by_id_idx" ON "grade_overrides"("set_by_id");

ALTER TABLE "grade_overrides" ADD CONSTRAINT "grade_overrides_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "grade_overrides" ADD CONSTRAINT "grade_overrides_set_by_id_fkey" FOREIGN KEY ("set_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PATTERN-008: closed to the Supabase Data API.
ALTER TABLE "grade_overrides" ENABLE ROW LEVEL SECURITY;

-- A row is written only by the assignment's professor, only after the review deadline, and a
-- cancellation only over an active override. The submission's row is locked, so two requests
-- for one team run one after the other.
CREATE FUNCTION "grade_overrides_guard_insert"() RETURNS TRIGGER AS $$
BEGIN
  PERFORM 1 FROM "submissions" WHERE "id" = NEW."submission_id" FOR UPDATE;
  IF NOT EXISTS (
    SELECT 1 FROM "submissions" s
    JOIN "assignments" a ON a."id" = s."assignment_id"
    WHERE s."id" = NEW."submission_id" AND a."created_by_id" = NEW."set_by_id"
  ) THEN
    RAISE EXCEPTION 'grade override only by the assignment''s professor' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "submissions" s
    JOIN "assignments" a ON a."id" = s."assignment_id"
    WHERE s."id" = NEW."submission_id" AND now() < a."review_deadline"
  ) THEN
    RAISE EXCEPTION 'grade override after the review deadline' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."grade" IS NULL AND (
    SELECT "grade" FROM "grade_overrides"
    WHERE "submission_id" = NEW."submission_id"
    ORDER BY "created_at" DESC, "id" DESC
    LIMIT 1
  ) IS NULL THEN
    RAISE EXCEPTION 'no grade override to cancel' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER "grade_overrides_guard_insert"
  BEFORE INSERT ON "grade_overrides"
  FOR EACH ROW EXECUTE FUNCTION "grade_overrides_guard_insert"();

-- A written row never changes; deleting a submission still deletes its rows.
CREATE FUNCTION "grade_overrides_guard_update"() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'grade override never changes' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER "grade_overrides_guard_update"
  BEFORE UPDATE ON "grade_overrides"
  FOR EACH ROW EXECUTE FUNCTION "grade_overrides_guard_update"();
