import { checked, createFields, editFields, markFields } from '../revision'
import { serialWrite } from '../catalog'
import { Injectable } from '@nestjs/common'
import { Breed, BreedType } from '@prisma/client'
import { PrismaService } from 'src/prisma.service'
import { BreedFilter } from 'src/utils/dtos'
import { BreedDto } from './breed.dto'

@Injectable()
export class BreedRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany({ language, type, ...filter }: BreedFilter) {
		return this.prisma.breed.findMany({
			where: {
				...filter,
				type: type === 'cats' ? BreedType.cat : type === 'dogs' ? { not: BreedType.cat } : undefined,
			},
			orderBy: language === 'en' ? { nameEn: 'asc' } : { name: 'asc' },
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
		return this.prisma.write(tx => tx.breed.create({ data: createFields(breed) }))
	}

	change(id: string, data: BreedDto) {
		return serialWrite(this.prisma, 'prices', tx =>
			checked(data.expectedUpdatedAt, tx.breed.update(editFields(id, data)))
		)
	}

	saveWork(
		id: string,
		expectedUpdatedAt: string,
		work: Pick<Breed, 'workText' | 'workTextEn'> & { beforeImage?: string; afterImage?: string }
	) {
		return checked(
			expectedUpdatedAt,
			this.prisma.write(tx => tx.breed.update(editFields(id, { ...work, expectedUpdatedAt })))
		)
	}
	markToDelete(id: string, expectedUpdatedAt?: string) {
		return serialWrite(this.prisma, 'prices', tx =>
			checked(expectedUpdatedAt, tx.breed.update(markFields(id, expectedUpdatedAt)))
		)
	}
}
