-- D-036: Supabase serves the public schema through its Data API to the anon and
-- authenticated roles. Row level security with no policies refuses them every row.
-- The app connects as the owner of these tables, which row level security does not
-- apply to, so nothing changes for it.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assignment_reviewers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assignment_teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assignment_withdrawals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "classes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "criterion_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "disputes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "login_failures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "review_ratings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "review_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rubric_criteria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rubrics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;

-- D-036: our functions resolve table names in public only, whatever the caller's search_path.
ALTER FUNCTION "rubric_is_locked"(UUID) SET search_path = public;
ALTER FUNCTION "rubric_criteria_guard_locked"() SET search_path = public;
ALTER FUNCTION "criterion_levels_guard_locked"() SET search_path = public;
ALTER FUNCTION "review_scores_lock_rubric"() SET search_path = public;
ALTER FUNCTION "rubrics_guard_update"() SET search_path = public;
ALTER FUNCTION "guard_archived_rubric"() SET search_path = public;
ALTER FUNCTION "assignments_lock_rubric"() SET search_path = public;
ALTER FUNCTION "reviews_guard_own_team"() SET search_path = public;
ALTER FUNCTION "review_scores_guard"() SET search_path = public;
ALTER FUNCTION "reviews_guard_update"() SET search_path = public;
ALTER FUNCTION "reviews_guard_calibration"() SET search_path = public;
ALTER FUNCTION "disputes_guard"() SET search_path = public;
ALTER FUNCTION "review_ratings_guard"() SET search_path = public;
