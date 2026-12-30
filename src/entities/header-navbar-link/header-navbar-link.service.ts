import { Injectable } from '@nestjs/common'
import { HeaderNavbarLinkRepository } from './header-navbar-link.repository'
import { HeaderNavbarLinkDto } from './header-navbar-link.dto'
import { FindManyFilter } from 'src/utils/dtos'

@Injectable()
export class HeaderNavbarLinkService {
	constructor(private readonly repository: HeaderNavbarLinkRepository) {}
	async findMany(filter: FindManyFilter) {
		const rows = await this.repository.findMany(filter)
		return rows
	}

	findById(id: string, editor: boolean) {
		return this.repository.findById(id, editor)
	}

	create(data: HeaderNavbarLinkDto) {
		return this.repository.save(data)
	}

	change(id: string, data: HeaderNavbarLinkDto) {
		return this.repository.save(data, id)
	}

	delete(id: string) {
		return this.repository.markToDelete(id)
	}
}
