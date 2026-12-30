import { Injectable } from '@nestjs/common'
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
		return this.prisma.user.findMany({ where, select: publicUser })
	}

	findById(id: string) {
		return this.prisma.user.findUnique({ where: { id }, select: publicUser })
	}

	create(data: UserDto) {
		return this.prisma.user.create({ data, select: publicUser })
	}

	change(id: string, data: Partial<UserDto>) {
		return this.prisma.user.update({
			where: { id },
			data: { ...data, sessions: { deleteMany: {} } },
			select: publicUser,
		})
	}
}
