import { Controller, Delete, Get, ServiceUnavailableException } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from './auth/decorators/auth.decorator'
import { PrismaService } from './prisma.service'

@Controller()
export class AppController {
	constructor(private readonly prisma: PrismaService) {}

	@Get('ready')
	async ready() {
		try {
			await this.prisma.$queryRaw`SELECT 1`
			return { ready: true }
		} catch {
			throw new ServiceUnavailableException()
		}
	}

	@Delete('delete-marked-for-deletion')
	@Auth(Role.deleteMarkedForDeletion)
	async deleteMarkedForDeletion() {
		const where = { isDeleted: true }
		// Cascades also remove unmarked prices, sublinks and sessions of purged parents.
		await this.prisma.$transaction([
			this.prisma.price.deleteMany({ where }),
			this.prisma.headerNavbarLink.deleteMany({ where }),
			this.prisma.procedure.deleteMany({ where }),
			this.prisma.breed.deleteMany({ where }),
			this.prisma.mainSlider.deleteMany({ where }),
			this.prisma.master.deleteMany({ where }),
			this.prisma.user.deleteMany({ where }),
			this.prisma.vacancy.deleteMany({ where }),
			this.prisma.value.deleteMany({ where }),
		])
	}
}
