import { FileModule } from 'src/file/file.module'
import { Module } from '@nestjs/common'
import { MasterController } from './master.controller'
import { MasterRepository } from './master.repository'
import { MasterService } from './master.service'

@Module({
	controllers: [MasterController],
	providers: [MasterService, MasterRepository],
	imports: [FileModule],
	exports: [MasterService],
})
export class MasterModule {}
