import { Versioned, Restore } from '../revision'
import { TextField, RestoreOnly } from 'src/utils/dtos'
import { IsEnum, MaxLength, IsOptional } from 'class-validator'
import { BreedType } from '@prisma/client'

export class BreedDto extends Versioned {
	@TextField()
	declare nameEn: string

	@TextField()
	declare name: string

	@IsEnum(BreedType)
	declare type: BreedType

	@RestoreOnly()
	isDeleted?: boolean
}

export class WorkDto extends Restore {
	// Accept legacy titles during the rolling update. They are no longer stored.
	@IsOptional() @TextField() @MaxLength(120) declare workTitleEn?: string
	@TextField() @MaxLength(1200) declare workTextEn: string
	@IsOptional() @TextField() @MaxLength(120) declare workTitle?: string
	@TextField() @MaxLength(1200) declare workText: string
}
