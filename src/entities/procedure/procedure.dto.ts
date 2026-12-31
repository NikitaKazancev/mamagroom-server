import { Versioned } from '../revision'
import { TextField, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class ProcedureDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	declare language: Language

	@TextField()
	declare name: string

	@IsOptional()
	@IsString()
	description?: string

	@RestoreOnly()
	isDeleted?: boolean
}
