import { IsInt } from 'class-validator';
import { msg } from '../i18n/messages';

/** D-028: the professor's 1–5 rating of a review's feedback; the range is checked by the database. */
export class RatingDto {
  @IsInt({ message: msg('results.chooseRating') })
  rating!: number;
}
