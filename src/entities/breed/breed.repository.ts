import { checked, createFields, editFields } from '../revision'
import { ConflictException } from '@nestjs/common'
import { serialWrite } from '../catalog'
import { Injectable } from '@nestjs/common'
import { Breed, BreedType } from '@prisma/client'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { type BooleanMappedType } from 'src/utils/types'
import { BreedDto } from './breed.dto'

@Injectable()
export class BreedRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(
		filter: FindManyFilter & { name?: string; type?: 'dogs' | 'cats' },
		selection?: BooleanMappedType<Breed>
	) {
		return this.prisma.breed.findMany({
			where: {
				...filter,
				type:
					filter.type === 'cats'
						? BreedType.cat
						: filter.type === 'dogs'
							? { not: BreedType.cat }
							: undefined,
			},
			select: selection,
			orderBy: { name: 'asc' },
		})
	}

	findById(id: string) {
		return this.prisma.breed.findUnique({
			where: {
				id,
			},
		})
	}

	create(breed: BreedDto) {
		return this.prisma.breed.create({ data: createFields(breed) })
	}

	change(id: string, data: BreedDto) {
		return serialWrite(this.prisma, 'prices', async tx => {
			const existing = await tx.breed.findUniqueOrThrow({ where: { id } })
			if (
				existing.language !== data.language &&
				(await tx.price.count({ where: { breedId: id } }))
			)
				throw new ConflictException('Cannot change language while prices are linked')
			return checked(data.expectedUpdatedAt, tx.breed.update(editFields(id, data)))
		})
	}

	saveWork(
		id: string,
		expectedUpdatedAt: string,
		work: Pick<Breed, 'beforeImage' | 'afterImage' | 'workTitle' | 'workText'>
	) {
		return checked(
			expectedUpdatedAt,
			this.prisma.breed.update(editFields(id, { ...work, expectedUpdatedAt }))
		)
	}
	markToDelete(id: string) {
		return this.prisma.breed.update({
			where: {
				id,
			},
			data: { isDeleted: true },
		})
	}
}
