-- D-038: the surnames of the team's members found in the submitted file, and where; NULL when none was found.
-- Shown only to the team. The table already has row level security (PATTERN-008); no new foreign key.
ALTER TABLE "submissions" ADD COLUMN "name_warning" JSONB;
