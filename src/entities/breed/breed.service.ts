import type { Language } from 'src/utils/constants'
import { localBreed } from '../translations'
import { FileService } from 'src/file/file.service'
import { imageUrl } from 'src/file/utils/file.functions'
import { Breed } from '@prisma/client'
import { WorkDto } from './breed.dto'
import { BadRequestException, Injectable } from '@nestjs/common'
import { BreedRepository } from './breed.repository'
import { BreedDto } from './breed.dto'
import { BreedFilter } from 'src/utils/dtos'

function present(row: Breed) {
	return {
		...row,
		beforeImage: imageUrl('breeds', row.beforeImage),
		afterImage: imageUrl('breeds', row.afterImage),
	}
}
@Injectable()
export class BreedService {
	constructor(
		private readonly repository: BreedRepository,
		private readonly files: FileService
	) {}
	findMany(filter: BreedFilter) {
		return this.repository.findMany(filter).then(rows => rows.map(row => localBreed(present(row), filter.language)))
	}

	findById(id: string, language?: Language) {
		return this.repository.findById(id).then(row => row && localBreed(present(row), language))
	}

	create(data: BreedDto) {
		return this.repository.create(data)
	}

	change(id: string, data: BreedDto) {
		return this.repository.change(id, data).then(present)
	}

	async work(
		id: string,
		dto: WorkDto,
		images: {
			before?: Express.Multer.File[]
			after?: Express.Multer.File[]
		} = {}
	) {
		const { expectedUpdatedAt, workText, workTextEn } = dto
		const before = images.before?.[0]
		const after = images.after?.[0]
		if (!!before !== !!after) {
			const current = await this.repository.findById(id)
			if (!current?.beforeImage || !current.afterImage)
				throw new BadRequestException('Both photos required for the first pair')
		}
		return this.files.withPair(before, after, photos =>
			this.repository.saveWork(id, expectedUpdatedAt, { ...photos, workText, workTextEn }).then(present)
		)
	}
	delete(id: string, expectedUpdatedAt?: string) {
		return this.repository.markToDelete(id, expectedUpdatedAt).then(present)
	}
}
