import { Injectable } from '@nestjs/common'
import { VacancyRepository } from './vacancy.repository'
import { VacancyDto } from './vacancy.dto'
import { FindManyFilter } from 'src/utils/dtos'

@Injectable()
export class VacancyService {
	constructor(private readonly repository: VacancyRepository) {}
	findMany(filter: FindManyFilter) {
		return this.repository.findMany(filter)
	}

	findById(id: string) {
		return this.repository.findById(id)
	}

	create(data: VacancyDto) {
		return this.repository.create(data)
	}

	change(id: string, data: VacancyDto) {
		return this.repository.change(id, data)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
