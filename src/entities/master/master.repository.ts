import { checked, createFields, editFields } from '../revision'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { MasterDto } from './master.dto'

@Injectable()
export class MasterRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(filter: FindManyFilter & { name?: string }) {
		return this.prisma.master.findMany({
			where: {
				...filter,
			},
			orderBy: [{ name: 'asc' }, { id: 'asc' }],
		})
	}

	findById(id: string) {
		return this.prisma.master.findUnique({
			where: {
				id,
			},
		})
	}

	create(master: MasterDto) {
		return this.prisma.master.create({ data: createFields(master) })
	}

	change(id: string, master: MasterDto) {
		return checked(master.expectedUpdatedAt, this.prisma.master.update(editFields(id, master)))
	}

	markToDelete(id: string) {
		return this.prisma.master.update({
			where: {
				id,
			},
			data: { isDeleted: true },
		})
	}
}
