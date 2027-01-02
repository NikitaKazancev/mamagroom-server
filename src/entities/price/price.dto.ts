import { Versioned } from '../revision'
import {
	IsNumber,
	IsBoolean,
	ValidateIf,
	IsOptional,
	IsString,
	IsInt,
	Min,
	Max,
	IsPositive,
	Matches,
} from 'class-validator'
import { FindManyFilter, Numeric, TextField, RestoreOnly } from 'src/utils/dtos'

export class PriceFilter extends FindManyFilter {
	@IsOptional() @TextField() breedId?: string
	@IsOptional() @TextField() procedureId?: string
	@IsOptional() @Numeric() @IsNumber() @Min(0) weight?: number
	@IsOptional() @Numeric() @IsNumber() @IsPositive() time?: number
}

export class PriceDto extends Versioned {
	@TextField() declare breedId: string
	@TextField() declare procedureId: string
	@IsOptional() @Numeric(true) @IsNumber() @Min(0) weight?: number | null
	@IsOptional() @Numeric(true) @IsNumber() @IsPositive() maxWeight?: number | null
	@ValidateIf((_, value) => value !== undefined) @IsBoolean() priceFrom?: boolean
	@IsOptional() @Numeric(true) @IsInt() @Min(1) @Max(2147483647)
	billingMinutes?: number | null
	@IsOptional() @TextField() @Matches(/^https:\/\/dkd\.su\/544725\/s\/[1-9]\d{0,18}$/)
	bookingUrl?: string | null
	@Numeric() @IsNumber() @IsPositive() declare time: number
	@Numeric() @IsInt() @Min(0) @Max(2147483647) declare price: number
	@IsOptional() @Numeric(true) @IsInt() @Min(0) @Max(2147483647) maxPrice?:
		number | null
	@IsOptional() @IsString() description?: string
	@IsOptional() @IsString() descriptionEn?: string
	@RestoreOnly() isDeleted?: boolean
}
