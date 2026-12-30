import { Injectable } from '@nestjs/common'
import { MainSliderRepository } from './main-slider.repository'
import { MainSliderDto } from './main-slider.dto'
import { DeletedFilter } from 'src/utils/dtos'
import { imageUrl } from 'src/file/utils/file.functions'
@Injectable()
export class MainSliderService {
	constructor(private readonly repository: MainSliderRepository) {}
	async findMany(filter: DeletedFilter) {
		const rows = await this.repository.findMany(filter)
		return rows.map((row) => ({
			...row,
			imageName: imageUrl('main-slider', row.imageName),
		}))
	}

	async findById(id: string) {
		const row = await this.repository.findById(id)
		if (row) row.imageName = imageUrl('main-slider', row.imageName)
		return row
	}

	create(data: MainSliderDto, filename?: string) {
		return this.repository.save({ ...data, imageName: filename })
	}

	change(id: string, data: MainSliderDto, filename?: string) {
		return this.repository.save({ ...data, imageName: filename }, id)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
