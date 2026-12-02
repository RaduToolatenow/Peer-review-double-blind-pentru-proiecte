-- Every foreign key in public gets an index that starts with its columns, so a lookup by
-- the key, or a delete of the row it points to, reads only the matching rows.
-- One index covers two keys where they share columns: review_scores (criterion_id, level_id)
-- and disputes (criterion_id, new_level_id).
CREATE INDEX "assignment_reviewers_user_id_idx" ON "assignment_reviewers"("user_id");
CREATE INDEX "assignment_teams_assignment_id_class_id_idx" ON "assignment_teams"("assignment_id", "class_id");
CREATE INDEX "assignment_teams_team_id_class_id_idx" ON "assignment_teams"("team_id", "class_id");
CREATE INDEX "assignment_withdrawals_user_id_idx" ON "assignment_withdrawals"("user_id");
CREATE INDEX "assignments_rubric_id_idx" ON "assignments"("rubric_id");
CREATE INDEX "assignments_class_id_idx" ON "assignments"("class_id");
CREATE INDEX "assignments_created_by_id_idx" ON "assignments"("created_by_id");
CREATE INDEX "classes_created_by_id_idx" ON "classes"("created_by_id");
CREATE INDEX "disputes_criterion_id_new_level_id_idx" ON "disputes"("criterion_id", "new_level_id");
CREATE INDEX "disputes_author_id_idx" ON "disputes"("author_id");
CREATE INDEX "disputes_decided_by_id_idx" ON "disputes"("decided_by_id");
CREATE INDEX "email_tokens_user_id_idx" ON "email_tokens"("user_id");
CREATE INDEX "email_tokens_assignment_id_idx" ON "email_tokens"("assignment_id");
CREATE INDEX "notifications_assignment_id_idx" ON "notifications"("assignment_id");
CREATE INDEX "notifications_dispute_id_idx" ON "notifications"("dispute_id");
CREATE INDEX "review_ratings_rated_by_id_idx" ON "review_ratings"("rated_by_id");
CREATE INDEX "review_scores_criterion_id_level_id_idx" ON "review_scores"("criterion_id", "level_id");
CREATE INDEX "reviews_reviewer_id_idx" ON "reviews"("reviewer_id");
CREATE INDEX "rubrics_created_by_id_idx" ON "rubrics"("created_by_id");
CREATE INDEX "submissions_team_id_idx" ON "submissions"("team_id");
CREATE INDEX "team_members_team_id_class_id_idx" ON "team_members"("team_id", "class_id");
CREATE INDEX "team_members_user_id_idx" ON "team_members"("user_id");
