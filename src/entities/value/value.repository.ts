import { checked, createFields, editFields } from '../revision'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { ValueDto } from './value.dto'
import { serialWrite } from '../catalog'
import { position } from '../ordering'
import { IMAGE_NOT_FOUND_URL } from 'src/utils/constants'
const orderBy = [{ order: 'asc' as const }, { id: 'asc' as const }]
@Injectable()
export class ValueRepository {
	constructor(private readonly prisma: PrismaService) {}
	findMany(filter: FindManyFilter) {
		return this.prisma.value.findMany({ where: filter, orderBy })
	}

	findById(id: string) {
		return this.prisma.value.findUnique({ where: { id } })
	}

	save(dto: ValueDto, id?: string) {
		return serialWrite(this.prisma, 'values', async (tx) => {
			const table = tx.value
			const current = id
				? await table.findUniqueOrThrow({ where: { id } })
				: null

			const scope = { language: dto.language }
			const previous =
				current?.language === dto.language ? current.order : undefined
			const order = await position(
				dto.order,
				previous,
				async () =>
					(
						await table.aggregate({
							where: scope,
							_max: { order: true },
						})
					)._max.order,
				(range, step) =>
					table.updateMany({
						where: {
							...scope,
							order: range,
							...(id ? { id: { not: id } } : {}),
						},
						data: { order: { increment: step } },
					})
			)
			const data = {
				...dto,
				order,
				imageName:
					dto.imageName ?? current?.imageName ?? IMAGE_NOT_FOUND_URL,
			}
			return id
				? checked(dto.expectedUpdatedAt, table.update({ ...editFields(id, data) }))
				: table.create({ data: createFields(data) })
		})
	}

	markToDelete(id: string) {
		return this.prisma.value.update({
			where: { id },
			data: { isDeleted: true },
		})
	}
}
