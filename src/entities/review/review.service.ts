import { Injectable, NotFoundException } from '@nestjs/common'
import { ReviewRepository } from './review.repository'
import { ReviewDto } from './review.dto'

@Injectable()
export class ReviewService {
	constructor(private readonly repository: ReviewRepository) {}
	findMany(limit?: number, after?: string) {
		return this.repository.findMany(limit, after)
	}

	async findById(id: string) {
		const row = await this.repository.findById(id)
		if (!row) throw new NotFoundException()

		return row
	}

	create(data: ReviewDto) {
		return this.repository.create(data)
	}

	change(id: string, data: ReviewDto) {
		return this.repository.change(id, data)
	}

	delete(id: string) {
		return this.repository.delete(id)
	}
}
