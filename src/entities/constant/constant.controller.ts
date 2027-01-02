import { Body, Controller, Delete, Get, Post, Put, Query } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from 'src/auth/decorators/auth.decorator'
import {
	ConstantDimensionsDto,
	ConstantDto,
	ConstantFilterDto,
} from './constant.dto'
import { ConstantService } from './constant.service'
@Controller('constants')
export class ConstantController {
	constructor(private readonly service: ConstantService) {}
	@Get('studio')
	studio() {
		return this.service.studio()
	}
	@Get()
	findMany(@Query() filter: ConstantFilterDto) {
		return this.service.findMany(filter)
	}
	@Post()
	@Auth(Role.constantPost)
	create(@Body() data: ConstantDto) {
		return this.service.create(data)
	}
	@Put()
	@Auth(Role.constantPut)
	change(@Body() data: ConstantDto) {
		return this.service.change(data)
	}
	@Delete()
	@Auth(Role.constantDelete)
	delete(@Query() key: ConstantDimensionsDto) {
		return this.service.delete(key)
	}
}
