import {
	BadRequestException,
	UnsupportedMediaTypeException,
} from '@nestjs/common'
import sharp from 'sharp'
import { IMAGE_NOT_FOUND_URL } from 'src/utils/constants'
import type { ImageFolder } from './file.constants'

export function imageUrl(folder: ImageFolder, stored?: string | null) {
	if (!stored) return null
	const prefix = '/static/' + folder + '/'
	// Older seeds stored a public path instead of a basename.
	const name = stored.startsWith(prefix) ? stored.slice(prefix.length) : stored
	if (
		name === IMAGE_NOT_FOUND_URL ||
		!/^[-a-z0-9_.]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(name)
	)
		return null
	return prefix + name
}

export async function encodeImage(file: Express.Multer.File, square = false) {
	const bytes = file?.buffer
	if (!bytes?.length) throw new BadRequestException('Image required')
	const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
	const png = bytes
		.subarray(0, 8)
		.equals(Buffer.from('89504e470d0a1a0a', 'hex'))
	const webp =
		bytes.toString('latin1', 0, 4) === 'RIFF' &&
		bytes.toString('latin1', 8, 12) === 'WEBP'
	if (!jpeg && !png && !webp)
		throw new UnsupportedMediaTypeException('Use JPEG, PNG or WebP')
	try {
		const input = sharp(bytes, {
			limitInputPixels: 24000000,
			failOn: 'warning',
		})
		const info = await input.metadata()
		if (square && info.width !== info.height) throw new BadRequestException('Square image required')
		if (!['jpeg', 'png', 'webp'].includes(info.format) || (info.pages ?? 1) > 1)
			throw new Error('Unsupported image')
		return await input
			.autoOrient()
			.resize({
				width: 2560,
				height: 2560,
				fit: 'inside',
				withoutEnlargement: true,
			})
			.webp({ quality: 85 })
			.toBuffer()
	} catch (error) {
		if (error instanceof BadRequestException) throw error
		throw new BadRequestException(
			'Expected a valid still image up to 24 megapixels'
		)
	}
}
