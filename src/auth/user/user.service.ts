import {
	ConflictException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { Prisma, Role } from '@prisma/client'
import { hash } from 'argon2'
import { FindManyFilter } from 'src/utils/dtos'
import { UserDto } from './user.dto'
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
		if (
			!actor.includes(Role.fullAccess) &&
			roles.some((role) => !actor.includes(role))
		) {
			throw new ForbiddenException()
		}
	}

	async create(user: UserDto, actor: Role[] = []) {
		this.checkRoles(actor, user.roles ?? [])
		const password = await hash(user.password)
		return this.save(this.repository.create({ ...user, password }))
	}

	async change(id: string, user: UserDto, actor: Role[]) {
		const current = await this.findById(id)
		this.checkRoles(actor, [...current.roles, ...(user.roles ?? [])])
		const password = await hash(user.password)
		return this.save(this.repository.change(id, { ...user, password }))
	}

	async delete(id: string, actor: Role[]) {
		this.checkRoles(actor, (await this.findById(id)).roles)
		return this.save(this.repository.change(id, { isDeleted: true }))
	}

	private async save<T>(operation: Promise<T>) {
		try {
			return await operation
		} catch (error) {
			if (error instanceof Prisma.PrismaClientKnownRequestError) {
				if (error.code === 'P2002')
					throw new ConflictException('Email already in use')
				if (error.code === 'P2025')
					throw new NotFoundException('User not found')
			}
			throw error
		}
	}
}
