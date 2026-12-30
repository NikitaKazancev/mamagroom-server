import { Role } from '@prisma/client'
import {
	ArrayUnique,
	IsArray,
	IsBoolean,
	IsEnum,
	IsOptional,
	IsString,
	MaxLength,
	ValidateIf,
} from 'class-validator'
import { RegisterDto } from '../auth.dto'

export class UserDto extends RegisterDto {
	@IsString()
	@MaxLength(150)
	@IsOptional()
	name?: string

	@ValidateIf((_, value) => value !== undefined)
	@IsArray()
	@ArrayUnique()
	@IsEnum(Role, { each: true })
	roles?: Role[]

	@ValidateIf((_, value) => value !== undefined)
	@IsBoolean()
	isDeleted?: boolean
}
