import { TextField, WebLink, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class VacancyDto {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@TextField()
	name: string

	@IsString()
	@IsOptional()
	description?: string

	@WebLink()
	link: string

	@RestoreOnly()
	isDeleted?: boolean
}
