import { ConflictException } from '@nestjs/common'
import type { Prisma } from '@prisma/client'

// Called inside the same locked transaction as the insert/update.
// Preserve zero-based legacy positions, and move only the affected siblings.
export async function position(
	requested: number | undefined,
	previous: number | undefined,
	maximum: () => Promise<number | null>,
	shift: (range: Prisma.IntFilter, step: number) => Promise<unknown>
) {
	if (requested === undefined) {
		if (previous !== undefined) return previous
		const last = await maximum()
		if (last !== null && last >= 2147483646)
			throw new ConflictException('Order limit exceeded')
		return (last ?? 0) + 1
	}
	if (previous === undefined && ((await maximum()) ?? 0) >= 2147483646)
		throw new ConflictException('Order limit exceeded')
	if (previous === undefined) await shift({ gte: requested }, 1)
	else if (requested < previous)
		await shift({ gte: requested, lt: previous }, 1)
	else if (requested > previous)
		await shift({ gt: previous, lte: requested }, -1)
	return requested
}
