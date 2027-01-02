import { checked, createFields, editFields, markFields } from '../revision'
import { serialWrite } from '../catalog'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { ProcedureDto } from './procedure.dto'

@Injectable()
export class ProcedureRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany({ language, ...filter }: FindManyFilter) {
		return this.prisma.procedure.findMany({
			where: filter,
			orderBy: language === 'en' ? { nameEn: 'asc' } : { name: 'asc' },
		})
	}

	findById(id: string) {
		return this.prisma.procedure.findUnique({
			where: {
				id,
			},
		})
	}

	create(procedure: ProcedureDto) {
		return this.prisma.write(tx => tx.procedure.create({ data: createFields(procedure) }))
	}

	change(id: string, data: ProcedureDto) {
		return serialWrite(this.prisma, 'prices', tx =>
			checked(data.expectedUpdatedAt, tx.procedure.update(editFields(id, data)))
		)
	}

	markToDelete(id: string, expectedUpdatedAt?: string) {
		return serialWrite(this.prisma, 'prices', tx =>
			checked(expectedUpdatedAt, tx.procedure.update(markFields(id, expectedUpdatedAt)))
		)
	}
}
