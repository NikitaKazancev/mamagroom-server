import type { Language } from 'src/utils/constants'
import { localProcedure } from '../translations'
import { Injectable } from '@nestjs/common'
import { ProcedureRepository } from './procedure.repository'
import { ProcedureDto } from './procedure.dto'
import { FindManyFilter } from 'src/utils/dtos'

@Injectable()
export class ProcedureService {
	constructor(private readonly repository: ProcedureRepository) {}
	findMany(filter: FindManyFilter) {
		return this.repository.findMany(filter).then(rows => rows.map(row => localProcedure(row, filter.language)))
	}

	findById(id: string, language?: Language) {
		return this.repository.findById(id).then(row => row && localProcedure(row, language))
	}

	create(data: ProcedureDto) {
		return this.repository.create(data)
	}

	change(id: string, data: ProcedureDto) {
		return this.repository.change(id, data)
	}

	delete(id: string, expectedUpdatedAt?: string) {
		return this.repository.markToDelete(id, expectedUpdatedAt)
	}
}
