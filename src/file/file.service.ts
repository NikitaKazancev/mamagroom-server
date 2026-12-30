import { Injectable, Logger } from '@nestjs/common'
import { readdir, stat } from 'node:fs/promises'
import * as path from 'path'
import { type FileName, type FilePath } from './utils/file.constants'

@Injectable()
export class FileService {
	private readonly logger = new Logger(FileService.name)
	async findOne(filePath: FilePath, name: FileName) {
		try {
			const fullPath = this.fullFileUrl(filePath)

			const files = await readdir(fullPath)
			const matchingFiles = files.filter(file => file.startsWith(name))

			if (!matchingFiles.length) return null

			const filesWithStats = await Promise.all(
				matchingFiles.map(async file => {
					const filePath = path.join(fullPath, file)
					const stats = await stat(filePath)
					return { file, mtime: stats.mtime }
				})
			)

			filesWithStats.sort((a: any, b: any) => b.mtime - a.mtime)
			return `/static/${filePath}/${filesWithStats[0].file}`
		} catch (error) {
			this.logger.error(`Ошибка при чтении директории: ${error.message}`)
			return null
		}
	}

	fullFileUrl(...imagePath: string[]) {
		// from "dist" folder
		return path.join(__dirname, '..', '..', '..', 'static', ...imagePath)
	}
}
