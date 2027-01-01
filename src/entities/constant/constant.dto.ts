import { Versioned } from '../revision'
import { IsIn, IsString, Matches, ValidateIf } from 'class-validator'
import { type Language, LANGUAGES_LIST } from 'src/utils/constants'
import { types, names } from './utils/constant.types'

export class ConstantDimensionsDto extends Versioned {
	@IsIn(types)
	declare type: string
	@IsIn(names)
	declare name: string
}
export class ConstantDto extends ConstantDimensionsDto {
	@IsString()
	@Matches(/\S/)
	declare value: string
	@ValidateIf((_, v) => v !== undefined)
	@IsString()
	@Matches(/\S/)
	valueEn?: string
}
export class ConstantFilterDto {
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(LANGUAGES_LIST)
	language?: Language
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(types)
	type?: string
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(names)
	name?: string
}
