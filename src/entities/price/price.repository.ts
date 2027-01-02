import { checked, createFields, editFields, markFields } from '../revision'
import {
	Injectable,
	BadRequestException,
	NotFoundException,
	ConflictException,
} from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { serialWrite } from '../catalog'
import { PriceDto, PriceFilter } from './price.dto'

const published = {
	breed: { isDeleted: false },
	procedure: { isDeleted: false },
}
const include = { procedure: { select: { name: true, nameEn: true, descriptionEn: true, id: true, isDeleted: true, description: true } } }

@Injectable()
export class PriceRepository {
	constructor(private readonly prisma: PrismaService) {}
	findMany({ language, ...filter }: PriceFilter) {
		return this.prisma.price.findMany({
			where: {
				...filter,
				...(filter.isDeleted === false ? published : {}),
			},
			include,
			orderBy: [
				{ procedure: language === 'en' ? { nameEn: 'asc' } : { name: 'asc' } },
				{ weight: { sort: 'asc', nulls: 'first' } },
				{ maxWeight: 'asc' },
				{ time: 'asc' },
				{ id: 'asc' },
			],
		})
	}

	findById(id: string, editor: boolean) {
		return this.prisma.price.findUnique({
			where: { id, ...(editor ? {} : published) },
			include,
		})
	}

	save(dto: PriceDto, id?: string) {
		return serialWrite(this.prisma, 'prices', async (tx) => {
			const current = id
				? await checked(dto.expectedUpdatedAt, tx.price.findUniqueOrThrow({
					where: editFields(id, dto).where,
				}))
				: null
			const { breedId, procedureId, time, price } = dto
			const weight =
				dto.weight === undefined
					? (current?.weight ?? null)
					: dto.weight
			const maxWeight = dto.maxWeight === undefined ? current?.maxWeight ?? null : dto.maxWeight
			if (maxWeight !== null && maxWeight <= (weight ?? 0))
				throw new BadRequestException('Maximum weight must exceed minimum weight')
			const maxPrice =
				dto.maxPrice === undefined
					? (current?.maxPrice ?? null)
					: dto.maxPrice
			if (maxPrice !== null && maxPrice < price)
				throw new BadRequestException('Maximum price is below price')
			const breed = await tx.breed.findUnique({
				where: { id: breedId, isDeleted: false },
			})
			const procedure = await tx.procedure.findUnique({
				where: { id: procedureId, isDeleted: false },
			})
			if (!breed || !procedure) throw new NotFoundException()
			const duplicate = await tx.price.findFirst({
				where: {
					breedId,
					procedureId,
					time,
					weight,
					maxWeight,
					...(id ? { id: { not: id } } : {}),
				},
				select: { id: true, isDeleted: true },
			})
			if (duplicate) throw new ConflictException(duplicate.isDeleted ? 'HIDDEN_DUPLICATE' : 'DUPLICATE')
			const priceFrom = maxPrice !== null || (dto.priceFrom ??
				(dto.maxPrice === null && current?.maxPrice != null ? false : current?.priceFrom ?? false))
			const data = { ...dto, weight, maxWeight, maxPrice, priceFrom }
			return id
				? checked(dto.expectedUpdatedAt, tx.price.update({ ...editFields(id, data), include }))
				: tx.price.create({ data: createFields(data), include })
		})
	}

	markToDelete(id: string, expectedUpdatedAt?: string) {
		return serialWrite(this.prisma, 'prices', tx =>
			checked(expectedUpdatedAt, tx.price.update(markFields(id, expectedUpdatedAt)))
		)
	}
}
