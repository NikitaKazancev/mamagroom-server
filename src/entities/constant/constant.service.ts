import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import {
	ConstantDimensionsDto,
	ConstantDto,
	ConstantFilterDto,
} from './constant.dto'
import { ConstantRepository } from './constant.repository'
import { constantNames } from './utils/constant.types'

function validateKey({ type, name }: ConstantFilterDto) {
	if (type && name && !constantNames[type].includes(name))
		throw new BadRequestException('Unknown constant for this section')
}

function validateConstant(data: ConstantDto) {
	validateKey(data)
	const { type, name, value } = data
	if (type === 'messenger') {
		if (data.valueEn !== undefined) throw new BadRequestException('Shared URL required')
		if (value === '') return
		const url = URL.parse(value)
		if (value.length > 2048 || !/^https:\/\/[^/]/i.test(value) || /[\s\\\p{Cc}]/u.test(value) ||
			!url || url.protocol !== 'https:' || url.username || url.password)
			throw new BadRequestException('Expected an HTTPS URL without credentials')
		return
	}
	if (!value.trim()) throw new BadRequestException('Non-empty value required')
	if (type !== 'reviews' || name === 'title') {
		if (!data.valueEn) throw new BadRequestException('Translation required')
		return
	}
	if (data.valueEn !== undefined) throw new BadRequestException('One shared number required')
	if (name.endsWith('amount')) {
		if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
			throw new BadRequestException('Expected a non-negative integer')
		return
	}
	const max = name === 'rating' ? 5 : 1
	if (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) > max)
		throw new BadRequestException('Expected a rating between 0 and ' + max)
}

@Injectable()
export class ConstantService {
	constructor(private readonly repository: ConstantRepository) {}
	studio() {
		return this.repository.studio()
	}
	findMany(filter: ConstantFilterDto) {
		validateKey(filter)
		return this.repository.findMany(filter)
	}
	create(data: ConstantDto) {
		if (data.type === 'messenger') throw new BadRequestException('Use PUT for messenger links')
		validateConstant(data)
		return this.write(this.repository.create(data))
	}
	change(data: ConstantDto) {
		validateConstant(data)
		return this.write(this.repository.change(data))
	}
	delete(key: ConstantDimensionsDto) {
		if (key.type === 'messenger') throw new BadRequestException('Clear the URL with PUT')
		validateKey(key)
		return this.write(this.repository.delete(key))
	}
	private async write<T>(query: Promise<T>) {
		try {
			return await query
		} catch (error) {
			if (error instanceof Prisma.PrismaClientKnownRequestError) {
				if (error.code === 'P2002')
					throw new ConflictException('Constant already exists')
				if (error.code === 'P2025')
					throw new NotFoundException('Constant not found')
			}
			throw error
		}
	}
}
