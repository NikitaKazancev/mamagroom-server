import { Transform } from 'class-transformer'
import { Versioned } from '../revision'
import { TextField, WebLink, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class VacancyDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	declare language: Language

	@TextField()
	declare name: string

	@IsString()
	@IsOptional()
	description?: string

	@Transform(({ value }) => value === '' ? null : value)
	@IsOptional()
	@WebLink()
	link?: string | null

	@RestoreOnly()
	isDeleted?: boolean
}
