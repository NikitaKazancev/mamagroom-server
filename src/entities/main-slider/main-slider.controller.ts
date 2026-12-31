import { CatalogRecovery, Restore } from '../revision'
import {
	CatalogGuard,
	CanViewDeleted,
	visibleFilter,
	visibleRecord,
} from '../catalog'
import { DeletedFilter } from 'src/utils/dtos'
import { FileService } from 'src/file/file.service'
import { imageUrl } from 'src/file/utils/file.functions'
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
	UploadedFile,
	UseInterceptors,
} from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from 'src/auth/decorators/auth.decorator'
import { ImageUpload } from 'src/file/utils/file.interceptors'
import { MainSliderDto } from './main-slider.dto'
import { MainSliderService } from './main-slider.service'

@Controller('main-slider')
export class MainSliderController {
	constructor(private readonly recovery: CatalogRecovery,
		private readonly service: MainSliderService,
		private readonly files: FileService
	) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: DeletedFilter,
		@CanViewDeleted([Role.mainSliderPut, Role.mainSliderDelete])
		editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.mainSliderPut, Role.mainSliderDelete])
		editor: boolean
	) {
		return visibleRecord(await this.service.findById(id), editor)
	}

	@Post()
	@Auth(Role.mainSliderPost)
	@UseInterceptors(ImageUpload)
	create(
		@Body() data: MainSliderDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('main-slider', file, (filename) =>
			this.service.create(data, filename)
		)
	}

	@Put(':id')
	@Auth(Role.mainSliderPut)
	@UseInterceptors(ImageUpload)
	change(
		@Param('id') id: string,
		@Body() data: MainSliderDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('main-slider', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Put(':id/restore')
	@Auth(Role.mainSliderPut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('mainSlider', id, dto)
	}

	@Delete(':id')
	@Auth(Role.mainSliderDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return {
			...record,
			imageName: imageUrl('main-slider', record.imageName),
		}
	}
}
