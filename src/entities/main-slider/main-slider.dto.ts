import { Versioned } from '../revision'
import { Position, RestoreOnly } from 'src/utils/dtos'
import { IsOptional, IsString } from 'class-validator'

export class MainSliderDto extends Versioned {
	@IsString()
	@IsOptional()
	imageName?: string

	@Position()
	order?: number

	@RestoreOnly()
	isDeleted?: boolean
}
