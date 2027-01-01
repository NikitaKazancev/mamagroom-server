import {
	BadRequestException,
	ConflictException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { Prisma, Role } from '@prisma/client'
import { hash } from 'argon2'
import { FindManyFilter } from 'src/utils/dtos'
import { UserDto, UpdateUserDto } from './user.dto'
import { UserRepository } from './user.repository'

@Injectable()
export class UserService {
	constructor(private readonly repository: UserRepository) {}

	findMany(filter: FindManyFilter) {
		return this.repository.findMany(filter)
	}

	async findById(id: string) {
		const user = await this.repository.findById(id)
		if (!user) throw new NotFoundException('User not found')
		return user
	}

	// Delegated editors cannot grant or modify privileges they do not have.
	private checkRoles(actor: Role[], roles: Role[]) {
		if (!actor.includes(Role.fullAccess) && roles.some(role => !actor.includes(role))) {
			throw new ForbiddenException()
		}
	}

	private normalize(roles: Role[]) {
		return roles.includes(Role.fullAccess) ? [Role.fullAccess] : roles
	}

	async create(user: UserDto, actor: Role[] = []) {
		const roles = this.normalize(user.roles ?? [])
		this.checkRoles(actor, roles)
		const password = await hash(user.password)
		return this.save(this.repository.create({ ...user, roles, password }))
	}

	async change(id: string, user: UpdateUserDto, actor: Role[]) {
		const { expectedUpdatedAt, ...data } = user
		if (!Object.values(data).some(v => v !== undefined))
			throw new BadRequestException('No changes supplied')
		this.checkRoles(actor, user.roles ?? [])

		if (user.roles) data.roles = this.normalize(user.roles)
		if (user.password !== undefined) data.password = await hash(user.password)
		return this.save(
			this.repository.change(id, data, roles => this.checkRoles(actor, roles), expectedUpdatedAt)
		)
	}

	async delete(id: string, actor: Role[], expectedUpdatedAt?: string) {
		return this.save(
			this.repository.change(
				id,
				{ isDeleted: true },
				roles => this.checkRoles(actor, roles),
				expectedUpdatedAt
			)
		)
	}

	private async save<T>(operation: Promise<T>) {
		try {
			return await operation
		} catch (error) {
			if (error instanceof Prisma.PrismaClientKnownRequestError) {
				if (error.code === 'P2034') throw new ConflictException('Concurrent change, retry')
				if (error.code === 'P2002') throw new ConflictException('Email already in use')
				if (error.code === 'P2025') throw new NotFoundException('User not found')
			}
			throw error
		}
	}
}
