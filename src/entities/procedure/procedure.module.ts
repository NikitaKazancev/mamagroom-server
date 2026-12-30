import { Module } from '@nestjs/common'
import { PrismaReadService, PrismaService } from 'src/prisma.service'
import { ProcedureController } from './procedure.controller'
import { ProcedureRepository } from './procedure.repository'
import { ProcedureService } from './procedure.service'

@Module({
	controllers: [ProcedureController],
	providers: [
		PrismaService,
		PrismaReadService,
		ProcedureService,
		ProcedureRepository,
	],
	exports: [ProcedureService],
})
export class ProcedureModule {}
