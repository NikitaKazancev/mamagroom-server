import { Module } from '@nestjs/common'
import { ConstantController } from './constant.controller'
import { ConstantRepository } from './constant.repository'
import { ConstantService } from './constant.service'

@Module({
	controllers: [ConstantController],
	providers: [ConstantService, ConstantRepository],
})
export class ConstantModule {}
