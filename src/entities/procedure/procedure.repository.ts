import { Injectable } from '@nestjs/common'
import { Procedure } from '@prisma/client'
import { PrismaReadService, PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { type BooleanMappedType } from 'src/utils/types'
import { ProcedureDto } from './procedure.dto'

@Injectable()
export class ProcedureRepository {
	constructor(
		private readonly prisma: PrismaService,
		private readonly prismaRead: PrismaReadService
	) {}

	findMany(
		filter: FindManyFilter & { name?: string },
		selection?: BooleanMappedType<Procedure>
	) {
		return this.prismaRead.procedure.findMany({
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
		return this.prismaRead.procedure.findUnique({
			where: {
				id,
			},
		})
	}

	findByName(name: string) {
		return this.prismaRead.procedure.findUnique({
			where: {
				name,
			},
		})
	}

	create(procedure: ProcedureDto) {
		return this.prisma.procedure.create({ data: procedure })
	}

	change(id: string, procedure: ProcedureDto) {
		return this.prisma.procedure.update({
			where: {
				id,
			},
			data: procedure,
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
