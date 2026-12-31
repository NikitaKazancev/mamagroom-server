import { DefaultValuePipe, ParseIntPipe, Query, BadRequestException } from '@nestjs/common'
import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from 'src/auth/decorators/auth.decorator'
import { ReviewDto } from './review.dto'
import { ReviewService } from './review.service'

@Controller('reviews')
export class ReviewController {
	constructor(private readonly service: ReviewService) {}

	@Get()
	findMany(@Query('limit', new DefaultValuePipe(0), ParseIntPipe) limit: number, @Query('after') after?: string) {
		if (limit < 0 || limit > 100 || (after && !limit)) throw new BadRequestException()
		return this.service.findMany(limit || undefined, after)
	}

	@Get(':id')
	async findById(@Param('id') id: string) {
		return this.service.findById(id)
	}

	@Post()
	@Auth(Role.reviewPost)
	create(@Body() data: ReviewDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.reviewPut)
	change(@Param('id') id: string, @Body() data: ReviewDto) {
		return this.service.change(id, data)
	}

	@Delete(':id')
	@Auth(Role.reviewDelete)
	async delete(@Param('id') id: string) {
		return this.service.delete(id)
	}
}
