import { CatalogRecovery, Restore } from '../revision'
import {
	CatalogGuard,
	CanViewDeleted,
	visibleFilter,
	visibleRecord,
} from '../catalog'
import {
	Body,
	UseGuards,
	Controller,
	Delete,
	Get,
	Param,
	Post,
	Put,
	Query,
} from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from 'src/auth/decorators/auth.decorator'
import { PriceDto, PriceFilter } from './price.dto'
import { PriceService } from './price.service'

@Controller('prices')
export class PriceController {
	constructor(private readonly recovery: CatalogRecovery, private readonly service: PriceService) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: PriceFilter,
		@CanViewDeleted([Role.pricePut, Role.priceDelete]) editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.pricePut, Role.priceDelete]) editor: boolean
	) {
		return visibleRecord(await this.service.findById(id, editor), editor)
	}

	@Post()
	@Auth(Role.pricePost)
	create(@Body() data: PriceDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.pricePut)
	change(@Param('id') id: string, @Body() data: PriceDto) {
		return this.service.change(id, data)
	}

	@Put(':id/restore')
	@Auth(Role.pricePut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('price', id, dto)
	}

	@Delete(':id')
	@Auth(Role.priceDelete)
	async delete(@Param('id') id: string) {
		return this.service.delete(id)
	}
}
