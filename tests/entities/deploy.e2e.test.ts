import { expect, it } from '@jest/globals'
import { PrismaReadService, PrismaService } from '../../src/prisma.service'

it('supports the two database probes used by the deployment Job', async () => {
	await Promise.all(
		[PrismaService, PrismaReadService].map(async (Client) => {
			const db = new Client()
			try {
				expect(await db.$queryRaw`SELECT 1::int AS ok`).toEqual([
					{ ok: 1 },
				])
			} finally {
				await db.$disconnect()
			}
		})
	)
})
