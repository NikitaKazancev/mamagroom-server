import { Versioned } from '../revision'
import { TextField, RestoreOnly } from 'src/utils/dtos'
import { IsOptional, IsString } from 'class-validator'

export class ProcedureDto extends Versioned {
	@TextField()
	declare nameEn: string

	@TextField()
	declare name: string

	@IsOptional()
	@IsString()
	description?: string

	@IsOptional()
	@IsString()
	descriptionEn?: string

	@RestoreOnly()
	isDeleted?: boolean
}
