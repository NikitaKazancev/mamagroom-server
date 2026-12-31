import { checked, createFields, editFields } from '../revision'
import {
	Injectable,
	BadRequestException,
	NotFoundException,
} from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { HeaderNavbarLinkDto } from './header-navbar-link.dto'
import { serialWrite } from '../catalog'
import { position } from '../ordering'

const orderBy = [{ order: 'asc' as const }, { id: 'asc' as const }]
@Injectable()
export class HeaderNavbarLinkRepository {
	constructor(private readonly prisma: PrismaService) {}
	findMany(filter: FindManyFilter) {
		return this.prisma.headerNavbarLink.findMany({
			where: filter.isDeleted === true
				? { language: filter.language, parentLinkId: null,
						OR: [{ isDeleted: true }, { sublinks: { some: { isDeleted: true } } }] }
				: { ...filter, parentLinkId: null },
			include: { sublinks: { where: filter, orderBy } },
			orderBy,
		})
	}

	findById(id: string, editor: boolean) {
		return this.prisma.headerNavbarLink.findUnique({
			where: {
				id,
				...(editor
					? {}
					: {
							OR: [
								{ parentLinkId: null },
								{ parent: { isDeleted: false } },
							],
						}),
			},
		})
	}

	save(dto: HeaderNavbarLinkDto, id?: string) {
		return serialWrite(this.prisma, 'menu', async (tx) => {
			const table = tx.headerNavbarLink
			const current = id
				? await table.findUniqueOrThrow({ where: { id } })
				: null
			const parentLinkId =
				dto.parentLinkId === undefined
					? (current?.parentLinkId ?? null)
					: dto.parentLinkId || null
			if (parentLinkId) {
				if (id === parentLinkId)
					throw new BadRequestException('Circular menu')
				const parent = await table.findUnique({
					where: { id: parentLinkId, isDeleted: false },
				})
				if (!parent) throw new NotFoundException()
				if (parent.link || !(dto.link === undefined ? current?.link : dto.link) ||
					parent.language !== dto.language || parent.parentLinkId)
					throw new BadRequestException('Invalid parent')
			}
			if (
				current &&
				(parentLinkId || dto.link || current.language !== dto.language) &&
				(await table.count({ where: { parentLinkId: id } }))
			)
				throw new BadRequestException('Move child links first')

			const scope = { language: dto.language, parentLinkId }
			const previous =
				current?.language === dto.language &&
				current.parentLinkId === parentLinkId
					? current.order
					: undefined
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
			const data = { ...dto, order, parentLinkId }
			return id
				? checked(dto.expectedUpdatedAt, table.update({ ...editFields(id, data) }))
				: table.create({ data: createFields(data) })
		})
	}

	markToDelete(id: string) {
		return this.prisma.headerNavbarLink.update({
			where: { id },
			data: { isDeleted: true },
		})
	}
}
