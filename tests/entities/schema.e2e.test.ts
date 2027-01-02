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
		await db.user.deleteMany({ where: { email: { startsWith: prefix } } })
		await app.close()
	})
	it('enforces both translated names independently', async () => {
		const data = { name: name('shared'), nameEn: name('shared') + " EN" }
		await db.procedure.create({ data })
		await expect(db.procedure.create({ data: { ...data, name: name('other') } })).rejects.toMatchObject(unique)
		await expect(db.procedure.create({ data })).rejects.toMatchObject(
			unique
		)
	})
	it('enforces price dimensions including null weight on direct writes', async () => {
		const data = { name: name('price'), nameEn: name('price') + " EN" }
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
		const data = { name: name('amount'), nameEn: name('amount') + " EN" }
		const breedId = (await db.breed.create({ data })).id
		const procedureId = (await db.procedure.create({ data })).id
		const tier = { breedId, procedureId, time: 60, price: 200 }
		for (const [fields, rule] of [
			[{ price: -1 }, 'price_amounts'],
			[{ maxPrice: 100 }, 'price_amounts'],
			[{ weight: -1 }, 'price_weight'],
			[{ weight: 5, maxWeight: 5 }, 'price_weight_range'],
			[{ billingMinutes: 0 }, 'price_billing'],
			[{ bookingUrl: 'https://dkd.su/123/s/456' }, 'price_booking_url'],
			[{ time: 0 }, 'price_time'],
		] as const) {
			await expect(
				db.price.create({ data: { ...tier, ...fields } })
			).rejects.toThrow(rule)
		}
	})
	it('rejects blank names in either translation', async () => {
		await expect(
			db.procedure.create({ data: { name: prefix, nameEn: ' ' } })
		).rejects.toThrow('procedures_english')
		await expect(
			db.procedure.create({ data: { name: '  ', nameEn: prefix } })
		).rejects.toThrow('procedures_text')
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
			const data = { name: name(path), nameEn: name(path) + " EN" }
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
 it('retires legacy tables without touching the catalog',async()=>{const result=await db.$queryRawUnsafe("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename IN ('header_navbar_links','main_slider','masters','reviews','vacancies','values')");expect(result).toEqual([])})
})
