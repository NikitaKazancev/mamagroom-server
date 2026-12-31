import { checked, createFields, editFields } from '../revision'
import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { ReviewDto } from './review.dto'

@Injectable()
export class ReviewRepository {
	constructor(private readonly prisma: PrismaService) {}

	findMany(take?: number, after?: string) {
		return this.prisma.review.findMany({
			take, ...(after ? { cursor: { id: after }, skip: 1 } : {}),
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
			data: { ...createFields(review), date: new Date(review.date) },
		})
	}

	change(id: string, review: ReviewDto) {
		return checked(review.expectedUpdatedAt, this.prisma.review.update(
			editFields(id, { ...review, date: new Date(review.date) }, false)
		))
	}

	delete(id: string) {
		return this.prisma.review.delete({
			where: {
				id,
			},
		})
	}
}
