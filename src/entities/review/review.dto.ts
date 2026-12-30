import { Type } from 'class-transformer'
import { IsDate, IsNumber, IsPositive, IsString } from 'class-validator'

export class ReviewDto {
	@IsString()
	name: string

	@IsNumber()
	@IsPositive()
	@Type(() => Number)
	rating: number

	@IsDate()
	@Type(() => Date)
	date: Date

	@IsString()
	description: string
}
