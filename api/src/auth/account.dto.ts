import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { msg } from '../i18n/messages';

const email = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

/** Exactly one @ and nothing after ulbsibiu.ro, so look-alike domains do not pass (D-010). */
export const UNIVERSITY_EMAIL = /^[^@\s]+@ulbsibiu\.ro$/;
const UNIVERSITY_MESSAGE = msg('auth.universityEmail');

class PasswordField {
  @IsString({ message: msg('auth.passwordMin') })
  @MinLength(10, { message: msg('auth.passwordMin') })
  @MaxLength(200, { message: msg('auth.passwordMax') })
  password!: string;
}

export class RegisterDto extends PasswordField {
  @Transform(email)
  @IsString({ message: UNIVERSITY_MESSAGE })
  @Matches(UNIVERSITY_EMAIL, { message: UNIVERSITY_MESSAGE })
  @MaxLength(200, { message: UNIVERSITY_MESSAGE })
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  joinCode?: string;
}

export class EmailDto {
  @Transform(email)
  @IsString({ message: msg('auth.enterEmail') })
  @IsNotEmpty({ message: msg('auth.enterEmail') })
  @MaxLength(200, { message: msg('auth.enterEmail') })
  email!: string;
}

export class TokenDto {
  @IsString({ message: msg('auth.invalidLink') })
  @IsNotEmpty({ message: msg('auth.invalidLink') })
  @MaxLength(200, { message: msg('auth.invalidLink') })
  token!: string;
}

export class ResetPasswordDto extends PasswordField {
  @IsString({ message: msg('auth.invalidLink') })
  @IsNotEmpty({ message: msg('auth.invalidLink') })
  @MaxLength(200, { message: msg('auth.invalidLink') })
  token!: string;
}
