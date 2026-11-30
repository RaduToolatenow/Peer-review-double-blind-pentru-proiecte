-- D-032: a submission has a link, a file or both; never neither, and never half a file.
ALTER TABLE "submissions" ALTER COLUMN "link" DROP NOT NULL,
ALTER COLUMN "file_key" DROP NOT NULL,
ALTER COLUMN "file_type" DROP NOT NULL;
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_link_or_file"
  CHECK ("link" IS NOT NULL OR "file_key" IS NOT NULL);
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_file_complete"
  CHECK (("file_key" IS NULL) = ("file_type" IS NULL));
