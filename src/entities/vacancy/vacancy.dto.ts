import { RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class VacancyDto {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@IsString()
	name: string

	@IsString()
	@IsOptional()
	description?: string

	@IsString()
	link: string

	@RestoreOnly()
	isDeleted?: boolean
}
