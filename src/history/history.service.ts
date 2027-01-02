import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma.service'
import { currentActor } from './actor'
import type { HistoryFilter, Cleanup } from './history.dto'

export function recordEvent(tx: Prisma.TransactionClient, event: {
	entity: 'purge' | 'retention' | 'background'
	objectId: string
	label: string
	action: 'purge' | 'cleanup' | 'create' | 'update'
	changes: Prisma.InputJsonObject
}) {
	const actor = currentActor()
	if (!actor) throw new UnauthorizedException()
	return tx.changeHistory.create({ data: { ...event, actorId: actor.id, actor: actor.label } })
}

const pageSize = 25
const literal = (text: string) => text.trim().replace(/[\\%_]/g, '\\$&')
function day(value: string) {
	const date = new Date(value + 'T00:00:00+03:00')
	if (!Number.isFinite(date.getTime())) throw new BadRequestException()
	return date
}

async function cutoff(db: Prisma.TransactionClient) {
	// Use epoch milliseconds so the driver cannot interpret a local wall clock as UTC.
	const [row] = await db.$queryRaw<{ ms: bigint }[]>`
		SELECT floor(extract(epoch FROM ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '1 year')) * 1000)::bigint AS ms`
	return new Date(Number(row.ms))
}

@Injectable()
export class HistoryService {
	constructor(private readonly db: PrismaService) {}

	async list(filter: HistoryFilter) {
		const { entity, objectId, action, actor, q, from, to, cursor } = filter
		if (from && to && from > to) throw new BadRequestException()
		const match = { contains: literal(q ?? ''), mode: 'insensitive' as const }
		const rows = await this.db.changeHistory.findMany({
			where: {
				entity, objectId, action,
				actor: actor ? { contains: literal(actor), mode: 'insensitive' } : undefined,
				OR: q ? [{ label: match }, { objectId: match }, { actorId: match }] : undefined,
				happenedAt: {
					gte: from ? day(from) : undefined,
					lt: to ? new Date(day(to).getTime() + 86400000) : undefined,
				},
				id: cursor ? { lt: BigInt(cursor) } : undefined,
			},
			orderBy: { id: 'desc' },
			take: pageSize + 1,
		})
		const items = rows.slice(0, pageSize).map(row => ({ ...row, id: String(row.id) }))
		return { items, next: rows.length > pageSize ? items[pageSize - 1].id : null }
	}

	async preview() {
		const before = await cutoff(this.db)
		const count = await this.db.changeHistory.count({ where: { happenedAt: { lt: before } } })
		return { before, count }
	}

	cleanup({ before, count }: Cleanup) {
		return this.db.$transaction(async tx => {
			const limit = new Date(before)
			if (limit > await cutoff(tx)) throw new BadRequestException()
			const result = await tx.changeHistory.deleteMany({ where: { happenedAt: { lt: limit } } })
			if (result.count !== count) throw new ConflictException('STALE_RECORD')
			await recordEvent(tx, {
				entity: 'retention', objectId: 'history', label: 'Очистка истории',
				action: 'cleanup', changes: { deleted: count, before: limit.toISOString() },
			})
			return result
		})
	}
}
