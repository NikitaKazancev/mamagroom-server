import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { Equals, ValidateIf } from 'class-validator'
import { type Language } from './constants'

export class FindManyFilter {
	language?: Language
	isDeleted?: boolean
}

// Only DELETE may mark a record. FormData serializes false as a string.
export const RestoreOnly = () =>
	applyDecorators(
		Transform(({ value }) => (value === 'false' ? false : value)),
		ValidateIf((_, value) => value !== undefined),
		Equals(false)
	)
