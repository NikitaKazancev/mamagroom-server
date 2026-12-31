import { Versioned } from '../revision'
import { Numeric, TextField } from 'src/utils/dtos'
import { IsInt, IsDateString, Min, Max } from 'class-validator'

export class ReviewDto extends Versioned {
	@TextField()
	declare name: string

	@Numeric() @IsInt() @Min(1) @Max(5) declare rating: number

	@IsDateString({ strict: true }) declare date: string

	@TextField()
	declare description: string
}
