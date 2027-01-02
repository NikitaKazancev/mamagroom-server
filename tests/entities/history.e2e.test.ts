import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import type { INestApplication } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { PrismaService } from '../../src/prisma.service'
import { testApp, purge } from '../app'
import { loginAdmin } from '../login-admin'

describe('Change history', () => {
	let app: INestApplication, db: PrismaService, admin: string, manager: string, userId: string
	const http = () => request(app.getHttpServer())
	const path = '/api/history'
	const cleanup = path + '/cleanup'
	const list = (query: object) => http().get(path).set('Authorization', admin).query(query)
	const credentials = { email: randomUUID() + '@example.test', password: 'Example-Test-123' }
	beforeAll(async () => {
		app = await testApp()
		db = app.get(PrismaService)
		admin = 'Bearer ' + await loginAdmin(app, '/api')
		userId = (await http().post('/api/users').set('Authorization', admin)
			.send({ ...credentials, roles: ['breedPost'] }).expect(201)).body.id
		manager = 'Bearer ' + (await http().post('/api/auth/login').send(credentials).expect(201)).body.token
	})
	afterAll(async () => {
		await db.user.deleteMany({ where: { id: userId } })
		await app.close()
	})

	it('protects the list, preview and execution, and validates filters', async () => {
		await http().get(path).expect(401)
		await http().get(path).set('Authorization', manager).expect(403)
		await http().get(cleanup).set('Authorization', manager).expect(403)
		await http().delete(cleanup).set('Authorization', manager).expect(403)
		await list({ from: '2026-02-29' }).expect(400)
		await list({ cursor: '-1' }).expect(400)
		await list({ entity: 'session' }).expect(400)
	})

	it('attributes concurrent edits, skips no-ops and retains history alongside purge totals', async () => {
		const data = { name: randomUUID(), nameEn: randomUUID(), type: 'smallDog' }
		const [breed, procedure] = await Promise.all([
			http().post('/api/breeds').set('Authorization', manager).send(data).expect(201),
			http().post('/api/procedures').set('Authorization', admin)
				.send({ name: data.name, nameEn: data.nameEn }).expect(201),
		])
		const objectId = breed.body.id
		const url = '/api/breeds/' + objectId
		const price = await db.price.create({ data: {
			breedId: objectId, procedureId: procedure.body.id, price: 2500, time: 60,
		} })
		expect((await list({ q: data.name, actor: credentials.email })).body.items)
			.toMatchObject([{ entity: 'breed', action: 'create', actorId: userId }])
		expect((await list({ objectId: procedure.body.id })).body.items)
			.toMatchObject([{ actor: 'admin@example.test' }])
		const edited = { ...data, nameEn: randomUUID() }
		await http().put(url).set('Authorization', admin).send(edited).expect(200)
		await http().put(url).set('Authorization', admin).send(edited).expect(200)
		const marked = await http().delete(url).set('Authorization', admin).expect(200)
		await http().put(url + '/restore').set('Authorization', admin)
			.send({ expectedUpdatedAt: marked.body.updatedAt }).expect(200)
		const events = (await list({ objectId })).body.items
		expect(events).toMatchObject([{ action: 'restore' }, { action: 'mark' }, { action: 'update' }, { action: 'create' }])
		expect(events[2].changes).toEqual({ name_en: { before: data.nameEn, after: edited.nameEn } })
		await http().delete(url).set('Authorization', admin).expect(200)
		await http().delete('/api/procedures/' + procedure.body.id).set('Authorization', admin).expect(200)
		const prior = await db.changeHistory.count({ where: { entity: 'purge' } })
		const ids = [objectId, price.id, procedure.body.id]
		const related = () => db.changeHistory.findMany({ where: { objectId: { in: ids } }, orderBy: { id: 'asc' } })
		const original = await related()
		const { body } = await purge(app, admin)
		expect(await db.changeHistory.count({ where: { entity: 'purge' } })).toBe(prior + 1)
		const totals = (await list({ entity: 'purge' })).body.items[0]
		expect(totals.actor).toBe('admin@example.test')
		expect(totals.changes).toMatchObject({ price: body.counts.price + body.counts.dependentPrices, breed: body.counts.breed })
		expect(Object.values(totals.changes)).not.toContain(0)
		expect(JSON.stringify(totals)).not.toContain(data.name)
		expect(await db.price.findUnique({ where: { id: price.id } })).toBeNull()
		expect(await related()).toEqual(original)
		for (const id of ids)
			expect((await list({ objectId: id })).body.items[0].objectId).toBe(id)
	})

	it('attributes self-registration and rolls back history with failed transactions', async () => {
		const email = randomUUID() + '@example.test'
		await http().post('/api/auth/register').send({ ...credentials, email }).expect(201)
		const { id } = await db.user.findUniqueOrThrow({ where: { email } })
		await expect(db.$transaction(async tx => {
			await tx.user.update({ where: { id }, data: { name: 'Rollback' } })
			throw new Error('Cancel')
		})).rejects.toThrow('Cancel')
		expect((await list({ objectId: id })).body.items)
			.toMatchObject([{ actorId: id, actor: 'Регистрация · ' + email, action: 'create' }])
		await db.user.delete({ where: { id } })
		expect((await list({ objectId: id })).body.items).toMatchObject([{ action: 'create', actorId: id }])
	})

	it('uses the original row on the first edit and after all object events expire', async () => {
		const data = { name: randomUUID(), nameEn: randomUUID(), type: 'smallDog' as const }
		const { id } = await db.breed.create({ data })
		const where = { entity: 'breed', objectId: id }
		const edit = async (before: string, after: string) => {
			await http().put('/api/breeds/' + id).set('Authorization', admin)
				.send({ ...data, name: after }).expect(200)
			const { body } = await list(where).expect(200)
			expect(body.items).toMatchObject([{
				action: 'update', actor: 'admin@example.test', changes: { name: { before, after } },
			}])
		}
		// A pre-journal object has no events. Then expire its first real edit via the public API.
		await db.changeHistory.deleteMany({ where })
		const renamed = randomUUID()
		await edit(data.name, renamed)
		await db.changeHistory.updateMany({ where, data: { happenedAt: new Date('2020-06-05T22:00:00Z') } })
		const { body: preview } = await http().get(cleanup).set('Authorization', admin).expect(200)
		expect(preview.count).toBe(1)
		await http().delete(cleanup).set('Authorization', admin).send(preview).expect(200)
		expect((await list(where)).body.items).toEqual([])
		await edit(renamed, randomUUID())
		await db.breed.delete({ where: { id } })
	})

	it('never returns password material or session changes', async () => {
		const password = 'Example-Test-234'
		await http().put('/api/users/' + userId).set('Authorization', admin)
			.send({ ...credentials, password, roles: ['userGet'] }).expect(200)
		const { body } = await list({ objectId: userId })
		expect(body.items).toHaveLength(2)
		expect(body.items[0].changes).toEqual({
			credential: { before: null, after: 'Пароль изменён' }, roles: { before: ['breedPost'], after: ['userGet'] },
		})
		expect(JSON.stringify(body)).not.toMatch(/Example-Test|argon2|password|token/i)
	})

	it('protects recent events, rolls back stale cleanup, paginates and logs cleanup', async () => {
		const data = { entity: 'retention', action: 'cleanup', objectId: randomUUID(), actor: 'Test', label: 'Test', changes: {} }
		await db.changeHistory.createMany({ data: Array.from({ length: 26 }, () => ({ ...data, happenedAt: new Date('2020-06-05T22:00:00Z') })) })
		const filters = { objectId: data.objectId, from: '2020-06-06', to: '2020-06-06' }
		const { body: page } = await list(filters)
		const [physical] = await db.$queryRaw<{ stamp: bigint }[]>`
			SELECT extract(epoch FROM happened_at)::bigint AS stamp FROM change_history WHERE object_id = ${data.objectId} LIMIT 1`
		expect(Number(physical.stamp) * 1000).toBe(Date.parse('2020-06-05T22:00:00Z'))
		expect(page.items).toHaveLength(25)
		expect(page.items[0].happenedAt).toBe('2020-06-05T22:00:00.000Z')
		expect((await list({ ...filters, cursor: page.next })).body.items).toHaveLength(1)
		const { body: preview } = await http().get(cleanup).set('Authorization', admin).expect(200)
		expect(preview.count).toBe(26)
		const [clock] = await db.$queryRaw<{ boundary: string }[]>`
			SELECT to_char((now() AT TIME ZONE 'UTC') - interval '1 year', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS boundary`
		expect(Math.abs(Date.parse(preview.before) - Date.parse(clock.boundary))).toBeLessThan(5000)
		const recent = await db.changeHistory.create({ data: { ...data, happenedAt: new Date(Date.parse(preview.before) + 1) } })
		const execute = (args: object) => http().delete(cleanup).set('Authorization', admin).send(args)
		await execute({ ...preview, before: new Date().toISOString() }).expect(400)
		await execute({ ...preview, count: 25 }).expect(409)
		await execute(preview).expect(200, { count: 26 })
		expect(await db.changeHistory.count({ where: { id: recent.id } })).toBe(1)
		// This boundary fixture ages past the cutoff as soon as the test finishes.
		await db.changeHistory.delete({ where: { id: recent.id } })
		expect((await list(filters)).body.items).toHaveLength(0)
		expect((await list({ entity: 'retention' })).body.items[0]).toMatchObject({
			actor: 'admin@example.test', changes: { deleted: 26, before: preview.before },
		})
		expect((await list({ objectId: userId })).body.items).toHaveLength(2)
	})
})
