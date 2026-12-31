import { CatalogRecovery, Restore } from '../revision'
import {
	CatalogGuard,
	CanViewDeleted,
	visibleFilter,
	visibleRecord,
} from '../catalog'
import { FindManyFilter } from 'src/utils/dtos'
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
import { VacancyDto } from './vacancy.dto'
import { VacancyService } from './vacancy.service'

@Controller('vacancies')
export class VacancyController {
	constructor(private readonly recovery: CatalogRecovery, private readonly service: VacancyService) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: FindManyFilter,
		@CanViewDeleted([Role.vacancyPut, Role.vacancyDelete]) editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.vacancyPut, Role.vacancyDelete]) editor: boolean
	) {
		return visibleRecord(await this.service.findById(id), editor)
	}

	@Post()
	@Auth(Role.vacancyPost)
	create(@Body() data: VacancyDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.vacancyPut)
	change(@Param('id') id: string, @Body() data: VacancyDto) {
		return this.service.change(id, data)
	}

	@Put(':id/restore')
	@Auth(Role.vacancyPut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('vacancy', id, dto)
	}

	@Delete(':id')
	@Auth(Role.vacancyDelete)
	async delete(@Param('id') id: string) {
		return this.service.delete(id)
	}
}
