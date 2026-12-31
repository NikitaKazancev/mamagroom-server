import { BadRequestException } from '@nestjs/common'
import { prefix } from './functions'

export const badRequest = (
	message: string,
	className: string,
	lang?: string
) => {
	throw new BadRequestException(`${prefix(className, lang)} ${message}`)
}
