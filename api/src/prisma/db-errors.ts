/**
 * The database enforces the rubric and class rules (D-011 to D-013) with constraints and
 * triggers. These helpers recognise those errors so routes can answer 409 with a clear message.
 */

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function codeOf(error: unknown): string | undefined {
  const code = (error as { code?: unknown })?.code;
  return typeof code === 'string' ? code : undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  return codeOf(error) === 'P2002' || messageOf(error).includes('duplicate key');
}

export function isForeignKeyViolation(error: unknown): boolean {
  return codeOf(error) === 'P2003' || messageOf(error).includes('violates foreign key constraint');
}

/** D-032: a submission with neither a link nor a file. */
export function isMissingLinkAndFile(error: unknown): boolean {
  return messageOf(error).includes('submissions_link_or_file');
}

export function isLockedRubric(error: unknown): boolean {
  return messageOf(error).includes('rubric is locked');
}

export function isArchivedRubric(error: unknown): boolean {
  return messageOf(error).includes('rubric is archived');
}

/** The date from "cannot archive rubric before <timestamp>", or null for any other error. */
export function archiveAllowedFrom(error: unknown): Date | null {
  const match = /cannot archive rubric before (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?)([+-]\d\d)(?::?(\d\d))?/.exec(
    messageOf(error),
  );
  if (!match) {
    return null;
  }
  const [, local, hours, minutes = '00'] = match;
  return new Date(`${local.replace(' ', 'T')}${hours}:${minutes}`);
}

/** D-023: a review with a missing criterion, short feedback, or a level or criterion that does not fit. */
export function isInvalidReview(error: unknown): boolean {
  const message = messageOf(error);
  return (
    message.includes('review_scores_feedback_length') ||
    message.includes('criterion is not in the review rubric') ||
    message.includes('review is incomplete') ||
    isForeignKeyViolation(error) ||
    isUniqueViolation(error)
  );
}

/** D-023: a sent review never changes. */
export function isSentReview(error: unknown): boolean {
  return messageOf(error).includes('review is already sent');
}

/** D-028: a rating outside 1–5. */
export function isRatingOutOfRange(error: unknown): boolean {
  return messageOf(error).includes('review_ratings_rating_range');
}

/** D-028: only a sent peer review is rated, never the professor's calibration review. */
export function isUnratableReview(error: unknown): boolean {
  return messageOf(error).includes('review rating needs a sent peer review');
}

/** D-039: an exclusion's reason shorter than 20 characters after trimming. */
export function isShortExclusionReason(error: unknown): boolean {
  return messageOf(error).includes('reviews_exclusion_reason_length');
}

/** D-039: only a sent peer review is excluded, never the professor's calibration review. */
export function isUnexcludableReview(error: unknown): boolean {
  return messageOf(error).includes('review exclusion needs a sent peer review');
}

/** D-039: an exclusion never changes. */
export function isAlreadyExcluded(error: unknown): boolean {
  return messageOf(error).includes('review is already excluded');
}

/** D-039: an excluded review is no longer disputed. */
export function isExcludedDispute(error: unknown): boolean {
  return messageOf(error).includes('dispute on an excluded review');
}

/** D-039: an excluded review's feedback is no longer rated. */
export function isExcludedRating(error: unknown): boolean {
  return messageOf(error).includes('review rating on an excluded review');
}

/** D-042: the override's grade is from 1 to 10. */
export function isOverrideGradeOutOfRange(error: unknown): boolean {
  return messageOf(error).includes('grade_overrides_grade_range');
}

/** D-042: the override's reason has at least 20 characters. */
export function isShortOverrideReason(error: unknown): boolean {
  return messageOf(error).includes('grade_overrides_reason_length');
}

/** D-042: a grade is overridden only after the review deadline. */
export function isEarlyOverride(error: unknown): boolean {
  return messageOf(error).includes('grade override after the review deadline');
}

/** D-042: a cancellation needs an active override. */
export function isNothingToCancel(error: unknown): boolean {
  return messageOf(error).includes('no grade override to cancel');
}
