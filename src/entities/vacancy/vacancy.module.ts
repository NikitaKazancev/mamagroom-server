import { Module } from '@nestjs/common'
import { VacancyController } from './vacancy.controller'
import { VacancyRepository } from './vacancy.repository'
import { VacancyService } from './vacancy.service'

@Module({
	controllers: [VacancyController],
	providers: [VacancyService, VacancyRepository],
	imports: [],
	exports: [VacancyService],
})
export class VacancyModule {}
