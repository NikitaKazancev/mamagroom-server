import { Versioned } from '../revision'
import { Numeric, TextField } from 'src/utils/dtos'
import { IsInt, IsDateString, Min, Max } from 'class-validator'

export class ReviewDto extends Versioned {
	@TextField()
	name: string

	@Numeric() @IsInt() @Min(1) @Max(5) rating: number

	@IsDateString({ strict: true }) date: string

	@TextField()
	description: string
}
