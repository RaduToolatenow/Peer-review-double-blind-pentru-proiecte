-- D-041: the weight, in percent, of a student's reviewer grade in their final grade.
ALTER TABLE "assignments" ADD COLUMN "reviewer_weight" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_reviewer_weight_range" CHECK ("reviewer_weight" BETWEEN 0 AND 50);

-- D-039: an excluded review can no longer be disputed; a dispute opened before stays and can be decided.
CREATE FUNCTION "disputes_guard_excluded"() RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "reviews" r WHERE r."id" = NEW."review_id" AND r."excluded_at" IS NOT NULL) THEN
    RAISE EXCEPTION 'dispute on an excluded review' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER "disputes_guard_excluded"
  BEFORE INSERT ON "disputes"
  FOR EACH ROW EXECUTE FUNCTION "disputes_guard_excluded"();

-- D-039: an excluded review's feedback is no longer rated.
CREATE FUNCTION "review_ratings_guard_excluded"() RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "reviews" r WHERE r."id" = NEW."review_id" AND r."excluded_at" IS NOT NULL) THEN
    RAISE EXCEPTION 'review rating on an excluded review' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER "review_ratings_guard_excluded"
  BEFORE INSERT OR UPDATE ON "review_ratings"
  FOR EACH ROW EXECUTE FUNCTION "review_ratings_guard_excluded"();
