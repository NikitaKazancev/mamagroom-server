import { Versioned } from '../revision'
import { TextField, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class MasterDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	declare language: Language

	@TextField()
	declare name: string

	@IsString()
	@IsOptional()
	description?: string

	@IsString()
	@IsOptional()
	imageName?: string

	@IsString()
	@IsOptional()
	position?: string

	@RestoreOnly()
	isDeleted?: boolean
}
