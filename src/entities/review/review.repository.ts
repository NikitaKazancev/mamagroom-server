import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { ReviewDto } from './review.dto'

@Injectable()
export class ReviewRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany() {
		return this.prisma.review.findMany({
			orderBy: [{ date: 'desc' }, { id: 'asc' }],
		})
	}

	findById(id: string) {
		return this.prisma.review.findUnique({
			where: {
				id,
			},
		})
	}

	create(review: ReviewDto) {
		return this.prisma.review.create({
			data: { ...review, date: new Date(review.date) },
		})
	}

	change(id: string, review: ReviewDto) {
		return this.prisma.review.update({
			where: {
				id,
			},
			data: { ...review, date: new Date(review.date) },
		})
	}

	delete(id: string) {
		return this.prisma.review.delete({
			where: {
				id,
			},
		})
	}
}
