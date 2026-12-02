import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { msg } from '../i18n/messages';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const email = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const EMAIL_MESSAGE = msg('auth.validEmail');

/** D-034, D-035: a professor or admin the admin adds; any email domain, unlike a student's sign-up (D-010). */
export class StaffDto {
  @Transform(email)
  @IsString({ message: EMAIL_MESSAGE })
  @IsEmail({}, { message: EMAIL_MESSAGE })
  @MaxLength(200, { message: EMAIL_MESSAGE })
  email!: string;

  @Transform(trim)
  @IsString({ message: msg('admin.enterFullName') })
  @IsNotEmpty({ message: msg('admin.enterFullName') })
  @MaxLength(100, { message: msg('admin.fullNameMax') })
  fullName!: string;
}
