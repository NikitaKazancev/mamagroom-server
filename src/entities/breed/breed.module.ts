import { FileModule } from 'src/file/file.module'
import { Module } from '@nestjs/common'
import { BreedController } from './breed.controller'
import { BreedRepository } from './breed.repository'
import { BreedService } from './breed.service'

@Module({
	imports: [FileModule],
	controllers: [BreedController],
	providers: [BreedService, BreedRepository],
	exports: [BreedService],
})
export class BreedModule {}
