import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { msg } from '../i18n/messages';

export class LoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: msg('auth.validEmail') })
  email!: string;

  @IsString({ message: msg('auth.enterPassword') })
  @IsNotEmpty({ message: msg('auth.enterPassword') })
  @MaxLength(200, { message: msg('auth.passwordMax') })
  password!: string;
}
