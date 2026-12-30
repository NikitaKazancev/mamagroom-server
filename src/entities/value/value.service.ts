import { Injectable } from '@nestjs/common'
import { ValueRepository } from './value.repository'
import { ValueDto } from './value.dto'
import { FindManyFilter } from 'src/utils/dtos'
import { imageUrl } from 'src/file/utils/file.functions'
@Injectable()
export class ValueService {
	constructor(private readonly repository: ValueRepository) {}
	async findMany(filter: FindManyFilter) {
		const rows = await this.repository.findMany(filter)
		return rows.map((row) => ({
			...row,
			imageName: imageUrl('values', row.imageName),
		}))
	}

	async findById(id: string) {
		const row = await this.repository.findById(id)
		if (row) row.imageName = imageUrl('values', row.imageName)
		return row
	}

	create(data: ValueDto, filename?: string) {
		return this.repository.save({ ...data, imageName: filename })
	}

	change(id: string, data: ValueDto, filename?: string) {
		return this.repository.save({ ...data, imageName: filename }, id)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
