import { IsBoolean, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';
import { msg } from '../i18n/messages';

/**
 * D-027: a dispute names the reviewer by their number on the results page and the criterion by
 * its position, never by id (D-014). The argument's length is checked by the database.
 */
export class DisputeDto {
  @IsInt({ message: msg('disputes.chooseReview') })
  reviewer!: number;

  @IsInt({ message: msg('disputes.chooseCriterion') })
  criterion!: number;

  @IsString({ message: msg('results.shortArgument') })
  argument!: string;
}

/** D-027: the professor's decision; upheld needs the corrected level of the disputed criterion. */
export class DecisionDto {
  @IsBoolean({ message: msg('disputes.chooseUpheld') })
  upheld!: boolean;

  @IsOptional()
  @IsUUID('all', { message: msg('disputes.wrongLevel') })
  levelId?: string;

  @IsString({ message: msg('disputes.shortDecision') })
  decision!: string;
}
