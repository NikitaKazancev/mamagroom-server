import { purge } from '../app'
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { randomUUID } from 'node:crypto'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { PrismaService } from '../../src/prisma.service'
import { loginAdmin } from '../login-admin'

describe('PostgreSQL integrity', () => {
	let app: INestApplication, db: PrismaService, admin: string
	const prefix = randomUUID()
	const name = (key: string) => prefix + key
	const http = () => request(app.getHttpServer())
	const unique = { code: 'P2002' }
	beforeAll(async () => {
		const mod = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()
		app = mod.createNestApplication()
		configureApp(app)
		await app.init()
		db = app.get(PrismaService)
		admin = 'Bearer ' + (await loginAdmin(app, '/api'))
	})
	afterAll(async () => {
		const where = { name: { startsWith: prefix } }
		await db.breed.deleteMany({ where })
		await db.procedure.deleteMany({ where })
		await db.master.deleteMany({ where })
		await db.headerNavbarLink.deleteMany({ where })
		await db.review.deleteMany({ where })
		await db.user.deleteMany({ where: { email: { startsWith: prefix } } })
		await app.close()
	})
	it('scopes names by language but identifies people by id', async () => {
		const data = { name: name('shared') }
		await db.procedure.create({ data })
		await db.procedure.create({ data: { ...data, language: 'en' } })
		await expect(db.procedure.create({ data })).rejects.toMatchObject(
			unique
		)
		const a = await db.master.create({ data })
		const b = await db.master.create({ data })
		expect(a.id).not.toBe(b.id)
	})
	it('enforces price dimensions including null weight on direct writes', async () => {
		const data = { name: name('price') }
		const breedId = (await db.breed.create({ data })).id
		const procedureId = (await db.procedure.create({ data })).id
		for (const weight of [null, 0, 10]) {
			const tier = { breedId, procedureId, weight, time: 60, price: 200 }
			await db.price.create({ data: tier })
			await expect(
				db.price.create({ data: { ...tier, price: 300 } })
			).rejects.toMatchObject(unique)
		}
	})
	it('checks amounts, duration and weight independently of the API', async () => {
		const data = { name: name('amount') }
		const breedId = (await db.breed.create({ data })).id
		const procedureId = (await db.procedure.create({ data })).id
		const tier = { breedId, procedureId, time: 60, price: 200 }
		for (const [fields, rule] of [
			[{ price: -1 }, 'price_amounts'],
			[{ maxPrice: 100 }, 'price_amounts'],
			[{ weight: -1 }, 'price_weight'],
			[{ time: 0 }, 'price_time'],
		] as const) {
			await expect(
				db.price.create({ data: { ...tier, ...fields } })
			).rejects.toThrow(rule)
		}
	})
	it('checks root menu positions at commit and allows swapping siblings', async () => {
		const create = (key: string, order: number) =>
			db.headerNavbarLink.create({ data: { name: name(key), order } })
		const a = await create('a', 10000)
		const b = await create('b', 10001)
		await db.$transaction([
			db.headerNavbarLink.update({
				where: { id: a.id },
				data: { order: b.order },
			}),
			db.headerNavbarLink.update({
				where: { id: b.id },
				data: { order: a.order },
			}),
		])
		await expect(create('collision', a.order)).rejects.toMatchObject(unique)
	})
	it('rejects invalid language, blank names and out-of-range ratings', async () => {
		await expect(
			db.procedure.create({ data: { name: prefix, language: 'de' } })
		).rejects.toThrow('procedures_language')
		await expect(
			db.procedure.create({ data: { name: '  ' } })
		).rejects.toThrow('procedures_text')
		await expect(
			db.review.create({
				data: {
					name: prefix,
					rating: 6,
					date: new Date(),
					description: 'text',
				},
			})
		).rejects.toThrow('reviews_rating')
	})
	it('defaults to no privileges, restricts fullAccess and owns its sessions', async () => {
		const data = { email: prefix + '@example.test', password: 'unused' }
		const user = await db.user.create({ data })
		expect(user.roles).toEqual([])
		await expect(
			db.user.update({
				where: { id: user.id },
				data: { roles: ['fullAccess', 'userGet'] },
			})
		).rejects.toThrow('users_admin_role')
		const session = await db.authSession.create({
			data: { userId: user.id, expiresAt: new Date() },
		})
		await db.user.delete({ where: { id: user.id } })
		expect(
			await db.authSession.findUnique({ where: { id: session.id } })
		).toBeNull()
	})
	it.each(['breeds', 'procedures'])(
		'restores visibility and only cascades on permanent removal of %s',
		async (path) => {
			const data = { name: name(path), language: 'ru' }
			const breedId = (await db.breed.create({ data })).id
			const procedureId = (await db.procedure.create({ data })).id
			const { id } = await db.price.create({
				data: { breedId, procedureId, time: 45, price: 100 },
			})
			const parent =
				'/api/' +
				path +
				'/' +
				(path === 'breeds' ? breedId : procedureId)
			const mark = () =>
				http().delete(parent).set('Authorization', admin).expect(200)
			await mark()
			await http()
				.get('/api/prices/' + id)
				.expect(404)
			expect(await db.price.findUnique({ where: { id } })).toMatchObject({
				isDeleted: false,
			})
			await http()
				.put(parent)
				.set('Authorization', admin)
				.send({
					...data,
					...(path === 'breeds' ? { type: 'smallDog' } : {}),
					isDeleted: false,
				})
				.expect(200)
			await http()
				.get('/api/prices/' + id)
				.expect(200)
			await mark()
			await purge(app, admin)
			expect(await db.price.findUnique({ where: { id } })).toBeNull()
			expect(await db.breed.count({ where: { id: breedId } })).toBe(
				path === 'breeds' ? 0 : 1
			)
			expect(
				await db.procedure.count({ where: { id: procedureId } })
			).toBe(path === 'procedures' ? 0 : 1)
		}
	)
	it('purges unmarked sublinks without deleting siblings of their parent', async () => {
		const path = '/api/delete-marked-for-deletion'
		const { body } = await http().get(path).set('Authorization', admin).expect(200)
		const root = await db.headerNavbarLink.create({
			data: { name: name('root'), order: 10200, isDeleted: true },
		})
		const child = await db.headerNavbarLink.create({
			data: { name: name('child'), parentLinkId: root.id, order: 0 },
		})
		const other = await db.headerNavbarLink.create({
			data: { name: name('other'), order: 10201 },
		})
		await http().delete(path).set('Authorization', admin).set('x-purge-revision', body.revision).expect(409)
		const report = await purge(app, admin)
		expect(report.body.counts.dependentLinks).toBe(1)
		expect(
			await db.headerNavbarLink.count({
				where: { id: { in: [root.id, child.id] } },
			})
		).toBe(0)
		expect(
			await db.headerNavbarLink.count({ where: { id: other.id } })
		).toBe(1)
	})
})
