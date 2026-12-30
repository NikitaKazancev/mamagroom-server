import { Injectable } from '@nestjs/common'
import { MasterRepository } from './master.repository'
import { MasterDto } from './master.dto'
import { FindManyFilter } from 'src/utils/dtos'
import { imageUrl } from 'src/file/utils/file.functions'
@Injectable()
export class MasterService {
	constructor(private readonly repository: MasterRepository) {}
	async findMany(filter: FindManyFilter) {
		const rows = await this.repository.findMany(filter)
		return rows.map((row) => ({
			...row,
			imageName: imageUrl('masters', row.imageName),
		}))
	}

	async findById(id: string) {
		const row = await this.repository.findById(id)

		if (row) row.imageName = imageUrl('masters', row.imageName)
		return row
	}

	create(data: MasterDto, filename?: string) {
		return this.repository.create({ ...data, imageName: filename })
	}

	change(id: string, data: MasterDto, filename?: string) {
		return this.repository.change(id, { ...data, imageName: filename })
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
