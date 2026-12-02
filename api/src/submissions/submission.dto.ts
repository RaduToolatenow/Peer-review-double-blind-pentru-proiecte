import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { msg } from '../i18n/messages';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** D-032: an empty link field means no link. */
const trimOrNone = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || undefined : value);

/** The text fields of the multipart upload; the file comes separately. */
export class SubmissionDto {
  @IsOptional()
  @Transform(trimOrNone)
  @IsString({ message: msg('submissions.linkFormat') })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: msg('submissions.linkFormat') })
  @MaxLength(2000, { message: msg('submissions.linkMax') })
  link?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('assignments.descriptionText') })
  @MaxLength(2000, { message: msg('submissions.descriptionMax') })
  description?: string;
}

/** The uploaded file as multer keeps it in memory. */
export interface UploadedFileData {
  buffer: Buffer;
  size: number;
}
