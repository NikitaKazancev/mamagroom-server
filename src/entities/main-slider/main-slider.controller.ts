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
import { MainSliderDto } from './main-slider.dto'
import { MainSliderService } from './main-slider.service'

@Controller('main-slider')
export class MainSliderController {
	constructor(
		private readonly service: MainSliderService,
		private readonly files: FileService
	) {}

	@Get()
	async findMany(
		@Query('isDeleted', OptionalParseBoolPipe) isDeleted?: boolean
	) {
		return await this.service.findMany({ isDeleted })
	}

	@Get(':id')
	async findById(@Param('id') id: string) {
		return await this.service.findById(id)
	}

	@Post()
	@Auth(Role.mainSliderPost)
	@UseInterceptors(ImageUpload)
	async create(
		@Body() data: MainSliderDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		this.castDataPropsTypes(data)
		return this.files.withImage('main-slider', file, (filename) =>
			this.service.create(data, filename)
		)
	}

	@Put(':id')
	@Auth(Role.mainSliderPut)
	@UseInterceptors(ImageUpload)
	async change(
		@Param('id') id: string,
		@Body() data: MainSliderDto,
		@UploadedFile() file?: Express.Multer.File
	) {
		this.castDataPropsTypes(data)
		return this.files.withImage('main-slider', file, (filename) =>
			this.service.change(id, data, filename)
		)
	}

	@Delete(':id')
	@Auth(Role.mainSliderDelete)
	async delete(@Param('id') id: string) {
		const record = await this.service.delete(id)
		return { ...record, imageName: imageUrl('main-slider', record.imageName) }
	}

	private castDataPropsTypes(data: MainSliderDto) {
		data.order = Number(data.order)
	}
}
