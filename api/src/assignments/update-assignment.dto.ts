import { Transform } from 'class-transformer';
import { IsIn, IsISO8601, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { msg } from '../i18n/messages';

/** D-041: the reviewer weight is a whole percentage from 0 to 50. */
const WEIGHTS = Array.from({ length: 51 }, (_, i) => i);

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateAssignmentDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('assignments.enterTitle') })
  @IsNotEmpty({ message: msg('assignments.enterTitle') })
  @MaxLength(200, { message: msg('assignments.titleMax') })
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('assignments.descriptionText') })
  @MaxLength(5000, { message: msg('assignments.descriptionMax') })
  description?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: msg('assignments.enterSubmissionDeadline') })
  submissionDeadline?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: msg('assignments.enterReviewDeadline') })
  reviewDeadline?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: msg('assignments.enterDisputeDeadline') })
  disputeDeadline?: string;

  /** D-041: one rule, so a wrong value gives one message. */
  @IsOptional()
  @IsIn(WEIGHTS, { message: msg('assignments.reviewerWeight') })
  reviewerWeight?: number;
}
