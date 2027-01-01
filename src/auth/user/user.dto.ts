import { Role } from '@prisma/client'
import {
	ArrayUnique,
	IsArray,
	IsEmail,
	IsISO8601,
	MinLength,
	IsEnum,
	IsOptional,
	IsString,
	MaxLength,
	ValidateIf,
} from 'class-validator'
import { NormalizeEmail } from '../auth.dto'
import { RestoreOnly } from 'src/utils/dtos'

class UserFields {
	@IsString()
	@MaxLength(150)
	@IsOptional()
	name?: string

	@ValidateIf((_, value) => value !== undefined)
	@IsArray()
	@ArrayUnique()
	@IsEnum(Role, { each: true })
	roles?: Role[]

	@RestoreOnly()
	isDeleted?: boolean
}

export class UserDto extends UserFields {
	@NormalizeEmail()
	@IsEmail()
	declare email: string
	@IsString()
	@MinLength(12)
	@MaxLength(256)
	declare password: string
}
export class UserVersion {
	@ValidateIf((_, v) => v !== undefined)
	@IsISO8601({ strict: true })
	expectedUpdatedAt?: string
}
export class UpdateUserDto extends UserFields {
	@ValidateIf((_, v) => v !== undefined)
	@IsISO8601({ strict: true })
	expectedUpdatedAt?: string
	@ValidateIf((_, value) => value !== undefined)
	@NormalizeEmail()
	@IsEmail()
	email?: string
	@ValidateIf((_, value) => value !== undefined)
	@IsString()
	@MinLength(12)
	@MaxLength(256)
	password?: string
}
