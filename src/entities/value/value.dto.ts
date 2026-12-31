import { Versioned } from '../revision'
import { TextField, Position, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { type Language, LANGUAGES_LIST } from 'src/utils/constants'

export class ValueDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	declare language: Language

	@TextField()
	declare title: string

	@TextField()
	declare description: string

	@IsString()
	@IsOptional()
	imageName?: string

	@Position()
	order?: number

	@RestoreOnly()
	isDeleted?: boolean
}
