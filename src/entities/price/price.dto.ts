import { RestoreOnly } from 'src/utils/dtos'
import { Type } from 'class-transformer'
import { IsNumber, IsOptional, IsString } from 'class-validator'
import { type RequiredFields } from 'src/utils/types'

export class PriceDto {
	@IsString()
	breedId: string

	@IsString()
	procedureId: string

	@IsNumber()
	@IsOptional()
	@Type(() => Number)
	weight?: number

	@IsNumber()
	@Type(() => Number)
	time: number

	@IsNumber()
	@Type(() => Number)
	price: number

	@IsNumber()
	@IsOptional()
	@Type(() => Number)
	maxPrice?: number

	@IsString()
	@IsOptional()
	description?: string

	@RestoreOnly()
	isDeleted?: boolean
}

export type RequiredPriceDto = RequiredFields<PriceDto, 'weight' | 'time'>
export type PriceDimensions = Pick<
	Required<PriceDto>,
	'breedId' | 'procedureId' | 'weight' | 'time'
>
