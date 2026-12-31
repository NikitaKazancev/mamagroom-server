import { Versioned, Restore } from '../revision'
import { TextField, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsEnum, MaxLength } from 'class-validator'
import { BreedType } from '@prisma/client'
import { type Language, LANGUAGES_LIST } from 'src/utils/constants'

export class BreedDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	declare language: Language

	@TextField()
	declare name: string

	@IsEnum(BreedType)
	declare type: BreedType

	@RestoreOnly()
	isDeleted?: boolean
}

export class WorkDto extends Restore {
	@TextField() @MaxLength(120) declare workTitle: string
	@TextField() @MaxLength(1200) declare workText: string
}
