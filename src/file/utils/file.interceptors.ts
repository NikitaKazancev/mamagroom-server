import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import { MAX_IMAGE_BYTES } from './file.constants'

// No disk writes until both the DTO and the image have passed validation.
export const ImageUpload = FileInterceptor('file', {
	storage: memoryStorage(),
	limits: {
		fileSize: MAX_IMAGE_BYTES,
		files: 1,
		fields: 16,
		fieldSize: 64 * 1024,
	},
})

export const PairUpload = FileFieldsInterceptor(
	[
		{ name: 'before', maxCount: 1 },
		{ name: 'after', maxCount: 1 },
	],
	{
		storage: memoryStorage(),
		limits: { fileSize: MAX_IMAGE_BYTES, files: 2, fields: 5, fieldSize: 8192 },
	}
)
