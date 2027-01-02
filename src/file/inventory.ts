import 'dotenv/config'
import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { PrismaService } from '../prisma.service'
import { STATIC_ROOT } from './utils/file.constants'

// Read-only. Never process page backgrounds, hidden temp files or paths from the database.
export async function inventory(db: PrismaService, root = STATIC_ROOT) {
	const works = await db.breed.findMany({
		select: { beforeImage: true, afterImage: true },
	})
	const used = new Set(works.flatMap(row =>
		[row.beforeImage, row.afterImage].filter((name): name is string => !!name).map(name => basename(name))
	))
	const missing = new Set(used)
	const candidates: string[] = []
	const dir = join(root, 'breeds')
	const files = await readdir(dir, { withFileTypes: true }).catch((err: NodeJS.ErrnoException) => {
		if (err.code === 'ENOENT') return []
		throw err
	})
	for (const file of files) {
		if (!file.isFile()) continue
		const active = used.has(file.name)
		if (!active && !/^[0-9a-f-]{36}\.webp$/.test(file.name)) continue
		const info = await stat(join(dir, file.name)).catch((err: NodeJS.ErrnoException) => {
			if (err.code !== 'ENOENT') throw err
		})
		if (!info || !info.isFile()) continue
		if (active) {
			if (info.size > 0) missing.delete(file.name)
		} else if (Date.now() - info.mtimeMs > 14 * 86400000) {
			candidates.push('breeds/' + file.name)
		}
	}
	return {
		referenced: used.size,
		missing: [...missing].map(name => 'breeds/' + name).sort(),
		candidates: candidates.sort(),
	}
}

if (require.main === module) {
	const db = new PrismaService()
	inventory(db)
		.then(report => {
			process.stdout.write(JSON.stringify(report) + '\n')
			if (report.missing.length) process.exitCode = 2
		})
		.catch(() => {
			process.exitCode = 1
		})
		.finally(() => db.$disconnect())
}
