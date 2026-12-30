import { Module } from '@nestjs/common'
import { FileController } from './file.controller'
import { FileService } from './file.service'
import { IMAGE_ROOT, STATIC_ROOT } from './utils/file.constants'

@Module({
	controllers: [FileController],
	providers: [FileService, { provide: IMAGE_ROOT, useValue: STATIC_ROOT }],
	exports: [FileService],
})
export class FileModule {}
