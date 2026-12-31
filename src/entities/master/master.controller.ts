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
import { MasterDto } from './master.dto'
import { MasterService } from './master.service'

@Controller('masters')
export class MasterController {
	constructor(private readonly recovery: CatalogRecovery,
		private readonly service: MasterService,
		private readonly files: FileService
	) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: FindManyFilter,
		@CanViewDeleted([Role.masterPut, Role.masterDelete]) editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.masterPut, Role.masterDelete]) editor: boolean
	) {
		return visibleRecord(await this.service.findById(id), editor)
	}

	@Post()
	@Auth(Role.masterPost)
	@UseInterceptors(ImageUpload)
	create(
		@Body() data: MasterDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('masters', file, (filename) =>
			this.service.create(data, filename)
		)
	}

	@Put(':id')
	@Auth(Role.masterPut)
	@UseInterceptors(ImageUpload)
	change(
		@Param('id') id: string,
		@Body() data: MasterDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('masters', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Put(':id/restore')
	@Auth(Role.masterPut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('master', id, dto)
	}

	@Delete(':id')
	@Auth(Role.masterDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return { ...record, imageName: imageUrl('masters', record.imageName) }
	}
}
