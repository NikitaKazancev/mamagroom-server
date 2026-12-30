import { FileService } from 'src/file/file.service'
import { imageUrl } from 'src/file/utils/file.functions'
import {
	Body,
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
import { OptionalParseBoolPipe } from 'src/pipes/optional-parse-bool.pipe'
import { type Language } from 'src/utils/constants'
import { MasterDto } from './master.dto'
import { MasterService } from './master.service'

@Controller('masters')
export class MasterController {
	constructor(
		private readonly service: MasterService,
		private readonly files: FileService
	) {}

	@Get()
	async findMany(
		@Query('language') language?: Language,
		@Query('isDeleted', OptionalParseBoolPipe) isDeleted?: boolean
	) {
		return await this.service.findMany({ language, isDeleted })
	}

	@Get(':id')
	async findById(@Param('id') id: string) {
		return await this.service.findById(id)
	}

	@Post()
	@Auth(Role.masterPost)
	@UseInterceptors(ImageUpload)
	async create(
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
	async change(
		@Param('id') id: string,
		@Body() data: MasterDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		return this.files.withImage('masters', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Delete(':id')
	@Auth(Role.masterDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return { ...record, imageName: imageUrl('masters', record.imageName) }
	}
}
