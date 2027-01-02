import type { Language } from 'src/utils/constants'
import { localPrice, catalogId } from '../translations'
import { Injectable } from '@nestjs/common'
import { PriceRepository } from './price.repository'
import { PriceDto, PriceFilter } from './price.dto'

@Injectable()
export class PriceService {
	constructor(private readonly repository: PriceRepository) {}
	findMany(filter: PriceFilter) {
		return this.repository.findMany({
			...filter,
			breedId: filter.breedId && catalogId(filter.breedId),
			procedureId: filter.procedureId && catalogId(filter.procedureId),
		}).then(rows => rows.map(row => localPrice(row, filter.language)))
	}

	findById(id: string, editor: boolean, language?: Language) {
		return this.repository.findById(id, editor).then(row => row && localPrice(row, language))
	}

	create(data: PriceDto) {
		return this.repository.save(data)
	}

	change(id: string, data: PriceDto) {
		return this.repository.save(data, id)
	}

	delete(id: string, expectedUpdatedAt?: string) {
		return this.repository.markToDelete(id, expectedUpdatedAt)
	}
}
