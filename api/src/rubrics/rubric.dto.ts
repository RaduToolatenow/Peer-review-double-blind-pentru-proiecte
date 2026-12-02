import { BadRequestException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { msg } from '../i18n/messages';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export const MAX_CRITERIA = 100;
const MAX_LEVELS = 10;

export interface LevelInput {
  score: number;
  descriptor: string;
}

export interface CriterionInput {
  title: string;
  weight: number;
  levels: LevelInput[];
}

export class RubricDto {
  @Transform(trim)
  @IsString({ message: msg('rubrics.enterTitle') })
  @IsNotEmpty({ message: msg('rubrics.enterTitle') })
  @MaxLength(200, { message: msg('rubrics.titleMax') })
  title!: string;

  // Each criterion is checked by checkCriteria, which names the criterion in its messages.
  @IsArray({ message: msg('rubrics.criteriaMissing') })
  @ArrayMaxSize(MAX_CRITERIA, { message: msg('rubrics.criteriaMax', { max: MAX_CRITERIA }) })
  criteria!: CriterionInput[];
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}

function isIntBetween(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

/** Validates the criteria of a rubric and returns them trimmed. Throws 400 with the first problem. */
export function checkCriteria(criteria: unknown[]): CriterionInput[] {
  return criteria.map((raw, index) => {
    const n = index + 1;
    const criterion = (raw ?? {}) as Partial<CriterionInput>;
    if (!isText(criterion.title, 200)) {
      throw new BadRequestException(msg('rubrics.criterionTitle', { n }));
    }
    if (!isIntBetween(criterion.weight, 1, 100)) {
      throw new BadRequestException(msg('rubrics.criterionWeight', { n }));
    }
    const levels = Array.isArray(criterion.levels) ? criterion.levels : [];
    if (levels.length < 2) {
      throw new BadRequestException(msg('rubrics.levelsMin', { n }));
    }
    if (levels.length > MAX_LEVELS) {
      throw new BadRequestException(msg('rubrics.levelsMax', { n, max: MAX_LEVELS }));
    }
    for (const level of levels) {
      if (!isIntBetween(level?.score, 0, 100)) {
        throw new BadRequestException(msg('rubrics.levelScore', { n }));
      }
      if (!isText(level?.descriptor, 2000)) {
        throw new BadRequestException(msg('rubrics.levelDescriptor', { n }));
      }
    }
    if (new Set(levels.map((level) => level.score)).size !== levels.length) {
      throw new BadRequestException(msg('rubrics.levelScoresDiffer', { n }));
    }
    return {
      title: criterion.title.trim(),
      weight: criterion.weight,
      levels: levels.map((level) => ({ score: level.score, descriptor: level.descriptor.trim() })),
    };
  });
}

export class SendRubricDto {
  @IsUUID('all', { message: msg('rubrics.chooseClass') })
  classId!: string;

  @Transform(trim)
  @IsString({ message: msg('assignments.enterTitle') })
  @IsNotEmpty({ message: msg('assignments.enterTitle') })
  @MaxLength(200, { message: msg('assignments.titleMax') })
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('assignments.descriptionText') })
  @MaxLength(5000, { message: msg('assignments.descriptionMax') })
  description?: string;

  @IsInt({ message: msg('rubrics.k') })
  @Min(1, { message: msg('rubrics.k') })
  k!: number;

  @IsISO8601({ strict: true }, { message: msg('assignments.enterSubmissionDeadline') })
  submissionDeadline!: string;

  @IsISO8601({ strict: true }, { message: msg('assignments.enterReviewDeadline') })
  reviewDeadline!: string;

  @IsISO8601({ strict: true }, { message: msg('assignments.enterDisputeDeadline') })
  disputeDeadline!: string;

  @IsIn(['ALL', 'SELECTED'], { message: msg('rubrics.chooseAppliesTo') })
  appliesTo!: 'ALL' | 'SELECTED';

  @IsOptional()
  @IsArray({ message: msg('rubrics.chooseTeams') })
  @IsUUID('all', { each: true, message: msg('rubrics.chooseTeams') })
  teamIds?: string[];
}
