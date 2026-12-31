import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { mkdir, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { IMAGE_ROOT, type ImageFolder, type PagePath } from './utils/file.constants'
import { encodeImage, imageUrl } from './utils/file.functions'

function errorCode(error: unknown) {
	return typeof error === 'object' && error !== null && 'code' in error
		? String(error.code)
		: 'UNKNOWN'
}

const current = 'main-bg-current.webp'
const legacy = /^main-bg(?:[-_][a-z0-9_-]+)?\.(?:webp|png|jpe?g|gif|avif)$/i

@Injectable()
export class FileService {
	private readonly logger = new Logger(FileService.name)
	constructor(@Inject(IMAGE_ROOT) private readonly root: string) {}

	async background(folder: PagePath) {
		const dir = join(this.root, folder)
		try {
			const active = await this.info(join(dir, current))
			if (active) return `/static/${folder}/${current}?v=${active.mtimeNs}`
			// Before the first replacement, keep the latest pre-existing background.
			const files = await readdir(dir, { withFileTypes: true })
			let newest: { name: string; time: bigint } | undefined
			for (const file of files) {
				if (!file.isFile() || !legacy.test(file.name)) continue
				const info = await this.info(join(dir, file.name))
				if (info && (!newest || info.mtimeNs > newest.time))
					newest = { name: file.name, time: info.mtimeNs }
			}
			return newest ? `/static/${folder}/${newest.name}` : null
		} catch (error) {
			if (errorCode(error) === 'ENOENT') return null
			this.unavailable(error)
		}
	}

	private async info(path: string) {
		try {
			return await stat(path, { bigint: true })
		} catch (error) {
			if (errorCode(error) === 'ENOENT') return null
			throw error
		}
	}

	async saveBackground(folder: PagePath, file: Express.Multer.File) {
		await this.publish(folder, current, file)
		return this.background(folder)
	}

	async withImage<T extends { imageName?: string | null }>(
		folder: ImageFolder,
		file: Express.Multer.File | undefined,
		save: (filename?: string) => Promise<T>
	) {
		const filename = file ? randomUUID() + '.webp' : undefined
		if (file && filename) await this.publish(folder, filename, file)
		let record: T
		try {
			record = await save(filename)
		} catch (error) {
			if (filename) await this.discard(join(this.root, folder, filename))
			throw error
		}
		return { ...record, imageName: imageUrl(folder, record.imageName) }
	}

	async withPair<T>(
		before: Express.Multer.File,
		after: Express.Multer.File,
		save: (first: string, second: string) => Promise<T>
	) {
		const first = randomUUID() + '.webp'
		const second = randomUUID() + '.webp'
		await this.publish('breeds', first, before)
		try {
			await this.publish('breeds', second, after)
			return await save(first, second)
		} catch (error) {
			await Promise.all(
				[first, second].map(name => this.discard(join(this.root, 'breeds', name)))
			)
			throw error
		}
	}

	private async publish(
		folder: PagePath | ImageFolder,
		name: string,
		file: Express.Multer.File
	) {
		const bytes = await encodeImage(file)
		const dir = join(this.root, folder)
		const temp = join(dir, '.' + randomUUID() + '.tmp')
		try {
			await mkdir(dir, { recursive: true })
			await writeFile(temp, bytes, { flag: 'wx' })
			await rename(temp, join(dir, name))
		} catch (error) {
			await this.discard(temp)
			this.unavailable(error)
		}
	}

	private async discard(path: string) {
		try {
			await unlink(path)
		} catch (error) {
			if (errorCode(error) !== 'ENOENT')
				this.logger.error('Image cleanup failed: ' + errorCode(error))
		}
	}
	private unavailable(error: unknown): never {
		this.logger.error('Image storage unavailable: ' + errorCode(error))
		throw new ServiceUnavailableException('Image storage unavailable')
	}
}
