import { checked, createFields, editFields } from '../revision'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { DeletedFilter } from 'src/utils/dtos'
import { MainSliderDto } from './main-slider.dto'
import { serialWrite } from '../catalog'
import { position } from '../ordering'
import { IMAGE_NOT_FOUND_URL } from 'src/utils/constants'
const orderBy = [{ order: 'asc' as const }, { id: 'asc' as const }]
@Injectable()
export class MainSliderRepository {
	constructor(private readonly prisma: PrismaService) {}
	findMany(filter: DeletedFilter) {
		return this.prisma.mainSlider.findMany({ where: filter, orderBy })
	}

	findById(id: string) {
		return this.prisma.mainSlider.findUnique({ where: { id } })
	}

	save(dto: MainSliderDto, id?: string) {
		return serialWrite(this.prisma, 'slider', async (tx) => {
			const table = tx.mainSlider
			const current = id
				? await table.findUniqueOrThrow({ where: { id } })
				: null

			const scope = {}
			const previous = current?.order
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
		return this.prisma.mainSlider.update({
			where: { id },
			data: { isDeleted: true },
		})
	}
}
