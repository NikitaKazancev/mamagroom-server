import { Module } from '@nestjs/common'
import { ReviewController } from './review.controller'
import { ReviewRepository } from './review.repository'
import { ReviewService } from './review.service'

@Module({
	controllers: [ReviewController],
	providers: [ReviewService, ReviewRepository],
	imports: [],
	exports: [ReviewService],
})
export class ReviewModule {}
