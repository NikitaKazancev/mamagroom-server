import { CatalogRecovery } from './entities/revision'
import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

@Global()
@Module({
	providers: [PrismaService, CatalogRecovery],
	exports: [PrismaService, CatalogRecovery],
})
export class PrismaModule {}
