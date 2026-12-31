import { ConflictException, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createHash } from 'node:crypto'
import { PrismaService } from './prisma.service'

async function plan(tx: Prisma.TransactionClient) {
	const select = { id: true, updatedAt: true }
	const where = { isDeleted: true }
	const orderBy = { id: 'asc' as const }
	const rows = {
		price: await tx.price.findMany({ select, where, orderBy }),
		headerNavbarLink: await tx.headerNavbarLink.findMany({ select, where, orderBy }),
		procedure: await tx.procedure.findMany({ select, where, orderBy }),
		breed: await tx.breed.findMany({ select, where, orderBy }),
		mainSlider: await tx.mainSlider.findMany({ select, where, orderBy }),
		master: await tx.master.findMany({ select, where, orderBy }),
		user: await tx.user.findMany({ select, where, orderBy }),
		vacancy: await tx.vacancy.findMany({ select, where, orderBy }),
		value: await tx.value.findMany({ select, where, orderBy }),
		dependentPrices: await tx.price.findMany({ select, orderBy, where: {
			isDeleted: false, OR: [{ breed: where }, { procedure: where }],
		} }),
		dependentLinks: await tx.headerNavbarLink.findMany({ select, orderBy,
			where: { isDeleted: false, parent: where } }),
		sessions: await tx.authSession.findMany({ select: { id: true }, orderBy, where: { user: where } }),
	}
	const revision = createHash('sha256').update(JSON.stringify(rows)).digest('hex')
	return { revision, counts: Object.fromEntries(Object.entries(rows).map(([name, list]) => [name, list.length])) }
}

@Injectable()
export class PurgeService {
	constructor(private readonly db: PrismaService) {}

	preview() {
		return this.db.$transaction(plan, { isolationLevel: 'RepeatableRead' })
	}

	execute(revision: string) {
		return this.db.$transaction(async tx => {
			const snapshot = await plan(tx)
			if (!revision || snapshot.revision !== revision) throw new ConflictException('STALE_RECORD')
			const where = { isDeleted: true }
			await tx.price.deleteMany({ where })
			await tx.headerNavbarLink.deleteMany({ where })
			await tx.procedure.deleteMany({ where })
			await tx.breed.deleteMany({ where })
			await tx.mainSlider.deleteMany({ where })
			await tx.master.deleteMany({ where })
			await tx.user.deleteMany({ where })
			await tx.vacancy.deleteMany({ where })
			await tx.value.deleteMany({ where })
			return snapshot
		}, { isolationLevel: 'Serializable' })
	}
}
