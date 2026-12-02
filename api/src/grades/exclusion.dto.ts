import { IsString } from 'class-validator';
import { msg } from '../i18n/messages';

/** D-039: the professor's reason for excluding a review; its length is checked by the database. */
export class ExclusionDto {
  @IsString({ message: msg('results.shortReason') })
  reason!: string;
}
