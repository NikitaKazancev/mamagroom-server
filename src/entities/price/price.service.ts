import { Injectable } from '@nestjs/common'
import { PriceRepository } from './price.repository'
import { PriceDto, PriceFilter } from './price.dto'

@Injectable()
export class PriceService {
	constructor(private readonly repository: PriceRepository) {}
	findMany(filter: PriceFilter) {
		return this.repository.findMany(filter)
	}

	findById(id: string, editor: boolean) {
		return this.repository.findById(id, editor)
	}

	create(data: PriceDto) {
		return this.repository.save(data)
	}

	change(id: string, data: PriceDto) {
		return this.repository.save(data, id)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
