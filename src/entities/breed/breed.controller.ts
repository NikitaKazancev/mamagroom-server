import { LocaleQuery } from 'src/utils/dtos'
import { catalogId } from '../translations'
import { CatalogRecovery, Restore } from '../revision'
import { CatalogGuard, CanViewDeleted, visibleFilter, visibleRecord } from '../catalog'
import { BreedFilter } from 'src/utils/dtos'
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
import { UploadedFiles, UseInterceptors } from '@nestjs/common'
import { PairUpload } from 'src/file/utils/file.interceptors'
import { BreedDto, WorkDto } from './breed.dto'
import { BreedService } from './breed.service'

@Controller('breeds')
export class BreedController {
	constructor(
		private readonly recovery: CatalogRecovery,
		private readonly service: BreedService
	) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: BreedFilter,
		@CanViewDeleted([Role.breedPut, Role.breedDelete]) editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Query() query: LocaleQuery,
		@Param('id') id: string,
		@CanViewDeleted([Role.breedPut, Role.breedDelete]) editor: boolean
	) {
		return visibleRecord(await this.service.findById(catalogId(id), query.language), editor)
	}

	@Post()
	@Auth(Role.breedPost)
	create(@Body() data: BreedDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.breedPut)
	change(@Param('id') id: string, @Body() data: BreedDto) {
		return this.service.change(id, data)
	}

	@Put(':id/work')
	@Auth(Role.breedPut)
	@UseInterceptors(PairUpload)
	work(
		@Param('id') id: string,
		@Body() dto: WorkDto,
		@UploadedFiles()
		images: { before?: Express.Multer.File[]; after?: Express.Multer.File[] }
	) {
		return this.service.work(id, dto, images)
	}
	@Put(':id/work/clear')
	@Auth(Role.breedPut)
	clear(@Param('id') id: string, @Body() dto: Restore) {
		return this.service.clear(id, dto.expectedUpdatedAt)
	}

	@Put(':id/restore')
	@Auth(Role.breedPut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('breed', id, dto)
	}

	@Delete(':id')
	@Auth(Role.breedDelete)
	async delete(@Param('id') id: string) {
		return this.service.delete(id)
	}
}
