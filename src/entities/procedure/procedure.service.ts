import { Injectable } from '@nestjs/common'
import { ProcedureRepository } from './procedure.repository'
import { ProcedureDto } from './procedure.dto'
import { FindManyFilter } from 'src/utils/dtos'

@Injectable()
export class ProcedureService {
	constructor(private readonly repository: ProcedureRepository) {}
	findMany(filter: FindManyFilter) {
		return this.repository.findMany(filter)
	}

	findById(id: string) {
		return this.repository.findById(id)
	}

	create(data: ProcedureDto) {
		return this.repository.create(data)
	}

	change(id: string, data: ProcedureDto) {
		return this.repository.change(id, data)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
