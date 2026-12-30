import { Injectable } from '@nestjs/common'
import { BreedRepository } from './breed.repository'
import { BreedDto } from './breed.dto'
import { BreedFilter } from 'src/utils/dtos'

@Injectable()
export class BreedService {
	constructor(private readonly repository: BreedRepository) {}
	findMany(filter: BreedFilter) {
		return this.repository.findMany(filter)
	}

	findById(id: string) {
		return this.repository.findById(id)
	}

	create(data: BreedDto) {
		return this.repository.create(data)
	}

	change(id: string, data: BreedDto) {
		return this.repository.change(id, data)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
