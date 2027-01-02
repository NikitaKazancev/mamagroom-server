import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import {
	IsBoolean,
	IsIn,
	IsISO8601,
	IsInt,
	IsString,
	Max,
	Min,
	Matches,
	Equals,
	ValidateIf,
} from 'class-validator'
import { LANGUAGES_LIST, type Language } from './constants'

// Use the full instant returned by Prisma, never an ISO week or a calendar day.
export const RevisionTime = () =>
	applyDecorators(
		IsISO8601({ strict: true }),
		Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/)
	)

export class DeletedFilter {
	@ValidateIf((_, v) => v !== undefined)
	@Transform(({ value }) =>
		value === 'false' ? false : value === 'true' ? true : value
	)
	@IsBoolean()
	isDeleted?: boolean
}
export class LocaleQuery {
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(LANGUAGES_LIST)
	language?: Language
}
export class FindManyFilter extends DeletedFilter {
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(LANGUAGES_LIST)
	language?: Language
}
export class BreedFilter extends FindManyFilter {
	@ValidateIf((_, v) => v !== undefined)
	@IsIn(['dogs', 'cats'])
	type?: 'dogs' | 'cats'
}
export const TextField = () =>
	applyDecorators(
		Transform(({ value }) =>
			typeof value === 'string' ? value.trim() : value
		),
		IsString(),
		Matches(/\S/)
	)
export const Numeric = (emptyAsNull = false) =>
	Transform(({ value }) => {
		if (typeof value !== 'string') return value
		if (emptyAsNull && value.trim() === '') return null
		return /^-?\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : value
	})
export const Position = () =>
	applyDecorators(
		ValidateIf((_, v) => v !== undefined),
		Numeric(),
		IsInt(),
		Min(0),
		Max(2147483646)
	)
export const WebLink = () =>
	applyDecorators(
		TextField(),
		Matches(/^(?:\/(?![\/\\])|https?:\/\/[^\s/\\]+)[^\s\\]*$/i)
	)

// Only DELETE may mark a record. FormData serializes false as a string.
export const RestoreOnly = () =>
	applyDecorators(
		Transform(({ value }) => (value === 'false' ? false : value)),
		ValidateIf((_, value) => value !== undefined),
		Equals(false)
	)
