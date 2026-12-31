import 'dotenv/config'
import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { PrismaService } from '../prisma.service'
import { STATIC_ROOT } from './utils/file.constants'

// Read-only. Never process page backgrounds, hidden temp files or paths from the database.
export async function inventory(db: PrismaService, root = STATIC_ROOT) {
	const select = { imageName: true }
	const works = await db.breed.findMany({
		select: { beforeImage: true, afterImage: true },
	})
	const groups = {
		breeds: works.flatMap(row =>
			[row.beforeImage, row.afterImage].map(imageName => ({ imageName }))
		),
		masters: await db.master.findMany({ select }),
		values: await db.value.findMany({ select }),
		'main-slider': await db.mainSlider.findMany({ select }),
	}
	const candidates: string[] = []
	for (const [folder, rows] of Object.entries(groups)) {
		const used = new Set(rows.map(row => basename(row.imageName || '')))
		const dir = join(root, folder)
		const files = await readdir(dir, { withFileTypes: true }).catch(
			(err: NodeJS.ErrnoException) => {
				if (err.code === 'ENOENT') return []
				throw err
			}
		)
		for (const file of files) {
			if (!file.isFile() || !/^[0-9a-f-]{36}\.webp$/.test(file.name) || used.has(file.name))
				continue
			const age = Date.now() - (await stat(join(dir, file.name))).mtimeMs
			if (age > 14 * 86400000) candidates.push(folder + '/' + file.name)
		}
	}
	return candidates
}

if (require.main === module) {
	const db = new PrismaService()
	inventory(db)
		.then(candidates => process.stdout.write(JSON.stringify({ candidates }) + '\n'))
		.catch(() => {
			process.exitCode = 1
		})
		.finally(() => db.$disconnect())
}
