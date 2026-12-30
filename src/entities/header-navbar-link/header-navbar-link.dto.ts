import { RestoreOnly } from 'src/utils/dtos'
import { Type } from 'class-transformer'
import {
	IsIn,
	IsNumber,
	IsOptional,
	IsPositive,
	IsString,
} from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'
import { type RequiredFields } from 'src/utils/types'

export class HeaderNavbarLinkDto {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@IsString()
	name: string

	@IsNumber()
	@IsPositive()
	@IsOptional()
	@Type(() => Number)
	order?: number

	@IsString()
	@IsOptional()
	link?: string

	@IsString()
	@IsOptional()
	parentLinkId?: string

	@RestoreOnly()
	isDeleted?: boolean
}

export type RequiredHeaderNavbarLinkDto = RequiredFields<
	HeaderNavbarLinkDto,
	'order'
>
