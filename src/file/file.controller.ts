import {
	Controller,
	Get,
	Post,
	Param,
	Query,
	UploadedFile,
	UseInterceptors,
} from '@nestjs/common'
import { Role } from '@prisma/client'
import { Equals, IsIn } from 'class-validator'
import { Auth } from 'src/auth/decorators/auth.decorator'
import { FileService } from './file.service'
import { PAGES, type Page, type PagePath } from './utils/file.constants'
import { ImageUpload } from './utils/file.interceptors'

class BackgroundQuery {
	@IsIn(PAGES.map((page) => 'pages/' + page))
	declare path: PagePath

	@Equals('main-bg')
	declare name: string
}
class PageParams {
	@IsIn(PAGES)
	declare page: Page
}

@Controller('files')
export class FileController {
	constructor(private readonly files: FileService) {}
	@Get()
	async findOne(@Query() query: BackgroundQuery) {
		return { fileUrl: await this.files.background(query.path) }
	}

	@Post('pages/:page/main-bg')
	@Auth(Role.filePostPut)
	@UseInterceptors(ImageUpload)
	async save(
		@Param() params: PageParams,
		@UploadedFile() file: Express.Multer.File
	) {
		return {
			fileUrl: await this.files.saveBackground(`pages/${params.page}`, file),
		}
	}
}
