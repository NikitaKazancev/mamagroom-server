import { CatalogRecovery, Restore } from '../revision'
import {
	CatalogGuard,
	CanViewDeleted,
	visibleFilter,
	visibleRecord,
} from '../catalog'
import { FindManyFilter } from 'src/utils/dtos'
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
import { ValueDto } from './value.dto'
import { ValueService } from './value.service'

@Controller('values')
export class ValueController {
	constructor(private readonly recovery: CatalogRecovery,
		private readonly service: ValueService,
		private readonly files: FileService
	) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: FindManyFilter,
		@CanViewDeleted([Role.valuePut, Role.valueDelete]) editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.valuePut, Role.valueDelete]) editor: boolean
	) {
		return visibleRecord(await this.service.findById(id), editor)
	}

	@Post()
	@Auth(Role.valuePost)
	@UseInterceptors(ImageUpload)
	create(@Body() data: ValueDto, @UploadedFile() file?: Express.Multer.File) {
		return this.files.withImage('values', file, (filename) =>
			this.service.create(data, filename)
		)
	}

	@Put(':id')
	@Auth(Role.valuePut)
	@UseInterceptors(ImageUpload)
	change(
		@Param('id') id: string,
		@Body() data: ValueDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('values', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Put(':id/restore')
	@Auth(Role.valuePut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('value', id, dto)
	}

	@Delete(':id')
	@Auth(Role.valueDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return { ...record, imageName: imageUrl('values', record.imageName) }
	}
}
