import { PurgeService } from './purge.service'
import { Controller, Delete, Headers, Get, ServiceUnavailableException } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from './auth/decorators/auth.decorator'
import { PrismaService } from './prisma.service'

@Controller()
export class AppController {
	constructor(private readonly prisma: PrismaService, private readonly purge: PurgeService) {}

	@Get('ready')
	async ready() {
		try {
			await this.prisma.$queryRaw`SELECT 1`
			return { ready: true }
		} catch {
			throw new ServiceUnavailableException()
		}
	}

	@Get('delete-marked-for-deletion')
	@Auth(Role.deleteMarkedForDeletion)
	preview() {
		return this.purge.preview()
	}

	@Delete('delete-marked-for-deletion')
	@Auth(Role.deleteMarkedForDeletion)
	deleteMarkedForDeletion(@Headers('x-purge-revision') revision: string) {
		return this.purge.execute(revision)
	}
}
