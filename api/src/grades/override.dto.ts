import { IsNumber, IsString, ValidateIf } from 'class-validator';
import { msg } from '../i18n/messages';

/**
 * D-042: the professor's grade for a team, with at most 2 decimals, or null to cancel the
 * override; the 1–10 range and the reason's length are checked by the database.
 */
export class OverrideDto {
  @ValidateIf((dto: OverrideDto) => dto.grade !== null)
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }, { message: msg('results.overrideGrade') })
  grade!: number | null;

  @IsString({ message: msg('results.shortReason') })
  reason!: string;
}
