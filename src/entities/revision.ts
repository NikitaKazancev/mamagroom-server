import { ConflictException, Injectable, BadRequestException } from '@nestjs/common'
import { IsISO8601, ValidateIf } from 'class-validator'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma.service'

export class Versioned {
	@ValidateIf((_, v) => v !== undefined)
	@IsISO8601({ strict: true })
	expectedUpdatedAt?: string
}

export class Restore {
	@IsISO8601({ strict: true })
	declare expectedUpdatedAt: string
}

export function createFields<T extends Versioned>({ expectedUpdatedAt, ...data }: T) {
	if (expectedUpdatedAt !== undefined) throw new BadRequestException()
	return data
}

export async function checked<T>(version: string | undefined, write: Promise<T>) {
	try {
		return await write
	} catch (error) {
		if (version !== undefined && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025')
			throw new ConflictException('STALE_RECORD')
		throw error
	}
}

// Legacy PUT callers can still restore during rollout. Versioned edits never alter visibility.
export function editFields<T extends Versioned>(id: string, input: T, soft = true) {
	const { expectedUpdatedAt, ...data } = input
	if (expectedUpdatedAt === undefined) return { where: { id }, data }
	if ('isDeleted' in data) delete data.isDeleted
	const updatedAt = new Date(expectedUpdatedAt)
	return {
		where: { id, updatedAt, ...(soft ? { isDeleted: false } : {}) },
		data: { ...data, updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
	}
}

@Injectable()
export class CatalogRecovery {
	constructor(private readonly db: PrismaService) {}

	async restore(model: 'breed' | 'procedure' | 'headerNavbarLink' | 'mainSlider' | 'master' | 'price' | 'vacancy' | 'value',
		id: string, { expectedUpdatedAt }: Restore) {
		const where = { id, updatedAt: new Date(expectedUpdatedAt), isDeleted: true }
		const data = { isDeleted: false }
		const result = await this.db.$transaction(async tx => {
			switch (model) {
				case 'price':
					return tx.price.updateMany({ where: { ...where, breed: { isDeleted: false }, procedure: { isDeleted: false } }, data })
				case 'headerNavbarLink':
					return tx.headerNavbarLink.updateMany({ where: { ...where,
						OR: [{ parentLinkId: null }, { parent: { isDeleted: false, link: null } }] }, data })
				case 'breed': return tx.breed.updateMany({ where, data })
				case 'procedure': return tx.procedure.updateMany({ where, data })
				case 'mainSlider': return tx.mainSlider.updateMany({ where, data })
				case 'master': return tx.master.updateMany({ where, data })
				case 'vacancy': return tx.vacancy.updateMany({ where, data })
				case 'value': return tx.value.updateMany({ where, data })
			}
		})
		if (!result.count) throw new ConflictException('STALE_RECORD')
		return { id, isDeleted: false }
	}
}
