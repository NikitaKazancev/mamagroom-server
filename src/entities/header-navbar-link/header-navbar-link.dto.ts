import { Versioned } from '../revision'
import { TextField, Position, WebLink, RestoreOnly } from 'src/utils/dtos'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { LANGUAGES_LIST, type Language } from 'src/utils/constants'

export class HeaderNavbarLinkDto extends Versioned {
	@IsIn(LANGUAGES_LIST)
	language: Language

	@TextField()
	name: string

	@Position()
	order?: number

	@WebLink()
	@IsOptional()
	link?: string

	@IsString()
	@IsOptional()
	parentLinkId?: string

	@RestoreOnly()
	isDeleted?: boolean
}
