import { checked, createFields, editFields } from '../revision'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { VacancyDto } from './vacancy.dto'

@Injectable()
export class VacancyRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(filter: FindManyFilter & { name?: string }) {
		return this.prisma.vacancy.findMany({
			where: {
				...filter,
			},
			orderBy: {
				name: 'asc',
			},
		})
	}

	findById(id: string) {
		return this.prisma.vacancy.findUnique({
			where: {
				id,
			},
		})
	}

	create(vacancy: VacancyDto) {
		return this.prisma.vacancy.create({ data: createFields(vacancy) })
	}

	change(id: string, vacancy: VacancyDto) {
		return checked(vacancy.expectedUpdatedAt, this.prisma.vacancy.update(editFields(id, vacancy)))
	}

	markToDelete(id: string) {
		return this.prisma.vacancy.update({
			where: {
				id,
			},
			data: { isDeleted: true },
		})
	}
}
