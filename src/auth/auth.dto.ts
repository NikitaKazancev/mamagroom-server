import { Transform } from 'class-transformer'
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator'

export const NormalizeEmail = () =>
	Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value
	)

export class AuthDto {
	@NormalizeEmail()
	@IsEmail()
	declare email: string

	@IsString()
	@MinLength(1)
	@MaxLength(256)
	declare password: string
}

export class RegisterDto extends AuthDto {
	@IsString()
	@MaxLength(256)
	@MinLength(12)
	declare password: string
}
