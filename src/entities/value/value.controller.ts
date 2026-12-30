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
import { ValueDto } from './value.dto'
import { ValueService } from './value.service'

@Controller('values')
export class ValueController {
	constructor(
		private readonly service: ValueService,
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
	@Auth(Role.valuePost)
	@UseInterceptors(ImageUpload)
	async create(
		@Body() data: ValueDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		this.castDataPropsTypes(data)
		return this.files.withImage('values', file, (filename) =>
			this.service.create(data, filename)
		)
	}

	@Put(':id')
	@Auth(Role.valuePut)
	@UseInterceptors(ImageUpload)
	async change(
		@Param('id') id: string,
		@Body() data: ValueDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		this.castDataPropsTypes(data)
		return this.files.withImage('values', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Delete(':id')
	@Auth(Role.valueDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return { ...record, imageName: imageUrl('values', record.imageName) }
	}

	private castDataPropsTypes(data: ValueDto) {
		data.order = Number(data.order)
	}
}
