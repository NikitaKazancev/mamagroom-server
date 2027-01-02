import { Prisma, Role } from '@prisma/client'
import { Injectable, ConflictException } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { FindManyFilter } from 'src/utils/dtos'
import { UserDto } from './user.dto'

export const publicUser = {
	id: true,
	email: true,
	name: true,
	roles: true,
	isDeleted: true,
	createdAt: true,
	updatedAt: true,
} as const

@Injectable()
export class UserRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(where: FindManyFilter) {
		return this.prisma.user.findMany({
			where,
			select: publicUser,
			orderBy: [{ email: 'asc' }, { id: 'asc' }],
		})
	}

	findById(id: string) {
		return this.prisma.user.findUnique({ where: { id }, select: publicUser })
	}

	create(data: UserDto) {
		return this.prisma.write(tx => tx.user.create({ data, select: publicUser }))
	}

	change(
		id: string,
		data: Partial<UserDto>,
		authorize: (roles: Role[]) => void,
		expectedUpdatedAt?: string
	) {
		return this.prisma.write(
			async tx => {
				const current = await tx.user.findUniqueOrThrow({
					where: { id },
					select: publicUser,
				})
				authorize(current.roles)
				if (expectedUpdatedAt && current.updatedAt.getTime() !== Date.parse(expectedUpdatedAt))
					throw new ConflictException('STALE_RECORD')
				const roles = data.roles ?? current.roles
				if (
					!current.isDeleted &&
					current.roles.includes(Role.fullAccess) &&
					(data.isDeleted || !roles.includes(Role.fullAccess))
				) {
					const another = await tx.user.findFirst({
						where: {
							id: { not: id },
							isDeleted: false,
							roles: { has: Role.fullAccess },
						},
						select: { id: true },
					})
					if (!another) throw new ConflictException('Cannot remove the last active administrator')
				}
				const revoke =
					data.password !== undefined ||
					(data.email !== undefined && data.email !== current.email) ||
					data.isDeleted === true ||
					roles.length !== current.roles.length ||
					roles.some(role => !current.roles.includes(role))
				return tx.user.update({
					where: { id },
					data: {
						...data,
						updatedAt: new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1)),
						...(revoke ? { sessions: { deleteMany: {} } } : {}),
					},
					select: publicUser,
				})
			},
			{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
		)
	}
}
