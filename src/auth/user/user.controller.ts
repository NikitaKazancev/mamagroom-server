import { CurrentUser } from '../decorators/current-user.decorator'
import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common'
import { Role } from '@prisma/client'
import { OptionalParseBoolPipe } from 'src/pipes/optional-parse-bool.pipe'
import { Auth } from '../decorators/auth.decorator'
import { UserDto, UpdateUserDto, UserVersion } from './user.dto'
import { UserService } from './user.service'

@Controller('users')
export class UserController {
	constructor(private readonly service: UserService) {}

	@Get()
	@Auth(Role.userGet)
	async findMany(@Query('isDeleted', OptionalParseBoolPipe) isDeleted?: boolean) {
		return await this.service.findMany({ isDeleted })
	}

	@Get(':id')
	@Auth(Role.userGet)
	async findById(@Param('id') id: string) {
		return await this.service.findById(id)
	}

	@Post()
	@Auth(Role.userPost)
	async create(@Body() data: UserDto, @CurrentUser('roles') roles: Role[]) {
		return await this.service.create(data, roles)
	}

	@Put(':id')
	@Auth(Role.userPut)
	async change(
		@Param('id') id: string,
		@Body() data: UpdateUserDto,
		@CurrentUser('roles') roles: Role[]
	) {
		return await this.service.change(id, data, roles)
	}

	@Delete(':id')
	@Auth(Role.userDelete)
	async delete(
		@Param('id') id: string,
		@CurrentUser('roles') roles: Role[],
		@Query() query: UserVersion
	) {
		return await this.service.delete(id, roles, query.expectedUpdatedAt)
	}
}
