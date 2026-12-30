import { TextField, Position, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { type Language, LANGUAGES_LIST } from 'src/utils/constants'

export class ValueDto {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@TextField()
	title: string

	@TextField()
	description: string

	@IsString()
	@IsOptional()
	imageName?: string

	@Position()
	order?: number

	@RestoreOnly()
	isDeleted?: boolean
}
