import { checked, createFields, editFields } from '../revision'
import { ConflictException } from '@nestjs/common'
import { serialWrite } from '../catalog'
import { Injectable } from '@nestjs/common'
import { Procedure } from '@prisma/client'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { type BooleanMappedType } from 'src/utils/types'
import { ProcedureDto } from './procedure.dto'

@Injectable()
export class ProcedureRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(
		filter: FindManyFilter & { name?: string },
		selection?: BooleanMappedType<Procedure>
	) {
		return this.prisma.procedure.findMany({
			where: {
				...filter,
			},
			select: selection,
			orderBy: {
				name: 'asc',
			},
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
		return this.prisma.procedure.create({ data: createFields(procedure) })
	}

	change(id: string, data: ProcedureDto) {
		return serialWrite(this.prisma, 'prices', async (tx) => {
			const existing = await tx.procedure.findUniqueOrThrow({
				where: { id },
			})
			if (
				existing.language !== data.language &&
				(await tx.price.count({ where: { procedureId: id } }))
			)
				throw new ConflictException(
					'Cannot change language while prices are linked'
				)
			return checked(data.expectedUpdatedAt, tx.procedure.update(editFields(id, data)))
		})
	}

	markToDelete(id: string) {
		return this.prisma.procedure.update({
			where: {
				id,
			},
			data: { isDeleted: true },
		})
	}
}
