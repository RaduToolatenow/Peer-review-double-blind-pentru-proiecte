import { BadRequestException, ConflictException } from '@nestjs/common';
import { msg } from '../i18n/messages';

export interface Deadlines {
  submissionDeadline: Date;
  reviewDeadline: Date;
  disputeDeadline: Date;
}

export const DEADLINE_KEYS: (keyof Deadlines)[] = ['submissionDeadline', 'reviewDeadline', 'disputeDeadline'];

/** New deadlines are in the future and in order: submission, review, disputes. */
export function checkNewDeadlines(deadlines: Deadlines, changed: readonly (keyof Deadlines)[], now: Date): void {
  if (changed.some((key) => deadlines[key] <= now)) {
    throw new BadRequestException(msg('assignments.deadlinesInFuture'));
  }
  if (!(deadlines.submissionDeadline < deadlines.reviewDeadline && deadlines.reviewDeadline < deadlines.disputeDeadline)) {
    throw new BadRequestException(msg('assignments.deadlinesOrder'));
  }
}

/** A deadline that has passed can no longer be changed. */
export function checkDeadlinesStillOpen(current: Deadlines, changed: readonly (keyof Deadlines)[], now: Date): void {
  const passed = changed.find((key) => current[key] <= now);
  if (passed) {
    throw new ConflictException(msg('assignments.deadlinePassed', { deadline: passed }));
  }
}
