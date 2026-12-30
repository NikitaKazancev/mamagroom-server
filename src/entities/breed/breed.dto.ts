import { RestoreOnly } from 'src/utils/dtos'
import { BreedType } from '@prisma/client'
import { IsEnum, IsIn, IsString } from 'class-validator'
import { type Language, LANGUAGES_LIST } from 'src/utils/constants'

export class BreedDto {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@IsString()
	name: string

	@IsEnum(BreedType)
	type: BreedType

	@RestoreOnly()
	isDeleted?: boolean
}
