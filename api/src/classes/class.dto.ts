import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { msg } from '../i18n/messages';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ClassDto {
  @Transform(trim)
  @IsString({ message: msg('classes.enterName') })
  @IsNotEmpty({ message: msg('classes.enterName') })
  @MaxLength(200, { message: msg('classes.nameMax') })
  name!: string;
}

export class TeamDto {
  @Transform(trim)
  @IsString({ message: msg('classes.enterTeamName') })
  @IsNotEmpty({ message: msg('classes.enterTeamName') })
  @MaxLength(200, { message: msg('classes.teamNameMax') })
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('classes.membersText') })
  @MaxLength(1000, { message: msg('classes.membersMax') })
  memberNames?: string;
}

export class UpdateTeamDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('classes.enterTeamName') })
  @IsNotEmpty({ message: msg('classes.enterTeamName') })
  @MaxLength(200, { message: msg('classes.teamNameMax') })
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: msg('classes.membersText') })
  @MaxLength(1000, { message: msg('classes.membersMax') })
  memberNames?: string;
}

export class JoinTeamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString({ message: msg('classes.enterCode') })
  @IsNotEmpty({ message: msg('classes.enterCode') })
  @MaxLength(20, { message: msg('classes.unknownCode') })
  code!: string;
}
