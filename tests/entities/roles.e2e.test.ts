import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication, RequestMethod } from '@nestjs/common'
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'
import { ModulesContainer } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import { Role } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { PrismaService } from '../../src/prisma.service'
import { JwtAuthGuard } from '../../src/auth/jwt/jwt.guard'
import { RoleGuard } from '../../src/auth/role/role.guard'
import { loginAdmin } from '../login-admin'

describe('Permissions', () => {
	let app: INestApplication, db: PrismaService, admin: string, adminId: string
	const http = () => request(app.getHttpServer())
	const users = '/api/users'
	const account = () => ({
		email: randomUUID() + '@example.test',
		password: randomUUID(),
	})
	const ids: string[] = []
	async function create(roles: Role[]) {
		const credentials = account()
		const { body } = await http()
			.post(users)
			.set('Authorization', admin)
			.send({ ...credentials, roles })
			.expect(201)
		ids.push(body.id)
		const token = await login(credentials)
		return { credentials, token, url: users + '/' + body.id, body }
	}
	async function login(credentials: ReturnType<typeof account>) {
		const { body } = await http().post('/api/auth/login').send(credentials).expect(201)
		return 'Bearer ' + body.token
	}
	beforeAll(async () => {
		const mod = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()
		app = mod.createNestApplication()
		configureApp(app)
		await app.init()
		db = app.get(PrismaService)
		admin = 'Bearer ' + (await loginAdmin(app, '/api'))
		adminId = (
			await db.user.findUniqueOrThrow({
				where: { email: 'admin@example.test' },
			})
		).id
	})
	afterAll(async () => {
		await db.user.deleteMany({ where: { id: { in: ids } } })
		await app.close()
	})

	it('binds each operation to its own role and both guards', () => {
		const resources: Record<string, string> = {
			users: 'user',
			breeds: 'breed',
			constants: 'constant',
			prices: 'price',
			procedures: 'procedure',
		}
		const covered = new Set<string>()
		for (const mod of app.get(ModulesContainer).values()) {
			for (const { metatype } of mod.controllers.values()) {
				if (!metatype) continue
				const path = Reflect.getMetadata(PATH_METADATA, metatype)
				if (path === 'auth') continue
				for (const name of Object.getOwnPropertyNames(metatype.prototype)) {
					if (name === 'constructor') continue
					const fn = metatype.prototype[name]
					const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn)]
					if (!method) continue
					const route = Reflect.getMetadata(PATH_METADATA, fn)
					if (method === 'GET' && !['users', 'history'].includes(path) && route !== 'delete-marked-for-deletion') continue
					const expected =
						path === 'history' ? (route === 'cleanup' ? 'historyDelete' : 'historyGet') : path === 'files'
							? 'filePostPut'
							: route === 'delete-marked-for-deletion'
								? 'deleteMarkedForDeletion'
								: resources[path] + method[0] + method.slice(1).toLowerCase()
					expect(Reflect.getMetadata('roles', fn)).toEqual([expected])
					expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toEqual([JwtAuthGuard, RoleGuard])
					covered.add(expected)
				}
			}
		}
		expect([...covered].sort()).toEqual(
			Object.values(Role)
				.filter(role => role !== Role.fullAccess)
				.sort()
		)
	})
	it('separates history reading, retention and trash even for delegated editors', async () => {
		const path = '/api/history'
		const cleanup = path + '/cleanup'
		const reader = await create(['historyGet'])
		const cleaner = await create(['historyDelete'])
		const combined = await create(['historyGet', 'historyDelete'])
		const operator = await create(['deleteMarkedForDeletion', 'userPut', 'userPost'])
		const get = (url: string, token: string) => http().get(url).set('Authorization', token)
		const clean = (token: string, body: object) => http().delete(cleanup).set('Authorization', token).send(body)
		for (const token of [reader.token, combined.token, admin])
			await get(path, token).expect(200)
		for (const { token } of [operator, cleaner]) await get(path, token).expect(403)
		for (const { token } of [reader, cleaner, combined]) {
			await get('/api/delete-marked-for-deletion', token).expect(403)
			await get(users, token).expect(403)
		}
		await http().post(users).set('Authorization', operator.token)
			.send({ ...account(), roles: ['historyDelete'] }).expect(403)
		await http().put(reader.url).set('Authorization', operator.token).send({ roles: [] }).expect(403)
		const previous = await get(cleanup, cleaner.token).expect(200)
		const old = await db.changeHistory.create({ data: {
			label: 'test', objectId: randomUUID(), entity: 'breed', action: 'update',
			changes: {}, actor: 'test', happenedAt: new Date('2020-01-01T00:00:00Z'),
		} })
		const { body } = await get(cleanup, cleaner.token).expect(200)
		expect(Object.keys(body).sort()).toEqual(['before', 'count'])
		expect(body.count).toBe(previous.body.count + 1)
		await get(cleanup, combined.token).expect(200)
		for (const { token } of [reader, operator]) {
			await get(cleanup, token).expect(403)
			await clean(token, body).expect(403)
		}
		await clean(cleaner.token, { ...body, before: new Date().toISOString() }).expect(400)
		expect(await db.changeHistory.count({ where: { id: old.id } })).toBe(1)
		await clean(cleaner.token, body).expect(200, { count: body.count })
		expect(await db.changeHistory.count({ where: { id: old.id } })).toBe(0)
		expect((await get(path + '?entity=retention', reader.token)).body.items[0])
			.toMatchObject({ actorId: cleaner.body.id, changes: { deleted: body.count } })
		await http().put(reader.url).set('Authorization', admin).send({ roles: [] }).expect(200)
		await get(path, reader.token).expect(401)
		await get(path, await login(reader.credentials)).expect(403)
	})
	it('requires breedPut for photos and has no separate unpublish action', async () => {
		const { token } = await create([Role.pricePut])
		await http().put('/api/breeds/demo/work').set('Authorization', token).expect(403)
		await http().put('/api/breeds/demo/work/clear').set('Authorization', admin).expect(404)
	})
	it('protects the last active administrator even during concurrent changes', async () => {
		const other = await create(['fullAccess', 'userGet'])
		expect(other.body.roles).toEqual(['fullAccess'])
		await http().get(users).set('Authorization', other.token).expect(200)
		const results = await Promise.all([
			http().delete(other.url).set('Authorization', other.token),
			http()
				.put(users + '/' + adminId)
				.set('Authorization', admin)
				.send({ roles: [] }),
		])
		try {
			expect(
				await db.user.count({
					where: { isDeleted: false, roles: { has: Role.fullAccess } },
				})
			).toBe(1)
			expect(results.map(r => r.status).sort()).toEqual([200, 409])
		} finally {
			await db.user.update({
				where: { id: adminId },
				data: { roles: ['fullAccess'] },
			})
			await db.user.delete({ where: { id: other.body.id } })
			admin = 'Bearer ' + (await loginAdmin(app, '/api'))
		}
		await http()
			.delete(users + '/' + adminId)
			.set('Authorization', admin)
			.expect(409)
		await http()
			.put(users + '/' + adminId)
			.set('Authorization', admin)
			.send({ roles: [] })
			.expect(409)
	})
	it('allows role-only changes, preserves passwords and expires sessions only on sensitive changes', async () => {
		const reader = await create(['userGet'])
		await http().get(users).set('Authorization', reader.token).expect(200)
		await http().post(users).set('Authorization', reader.token).send(account()).expect(403)
		await http().put(reader.url).set('Authorization', admin).send({ name: 'Reader' }).expect(200)
		await http().get(reader.url).set('Authorization', reader.token).expect(200)
		await http().put(reader.url).set('Authorization', admin).send({ roles: [] }).expect(200)
		await http().get(users).set('Authorization', reader.token).expect(401)
		const token = await login(reader.credentials)
		await http().get(users).set('Authorization', token).expect(403)
		await http().delete(reader.url).set('Authorization', admin).expect(200)
		await http().get('/api/auth/me').set('Authorization', token).expect(401)
		await http().put(reader.url).set('Authorization', admin).send({ isDeleted: false }).expect(200)
		await login(reader.credentials)
	})
	it('limits delegation to the permissions of the editor and separates deletion', async () => {
		const editor = await create(['userPost', 'userPut', 'breedPut'])
		const target = await create([])
		await http()
			.post(users)
			.set('Authorization', editor.token)
			.send({ ...account(), roles: ['fullAccess'] })
			.expect(403)
		await http()
			.put(users + '/' + adminId)
			.set('Authorization', editor.token)
			.send({ name: 'Example' })
			.expect(403)
		await http()
			.put(target.url)
			.set('Authorization', editor.token)
			.send({ roles: ['userDelete'] })
			.expect(403)
		await http()
			.put(target.url)
			.set('Authorization', editor.token)
			.send({ roles: ['breedPut'] })
			.expect(200)
		await http().delete(target.url).set('Authorization', editor.token).expect(403)
		await http()
			.put('/api/breeds/fixture')
			.set('Authorization', editor.token)
			.send({ name: 'Test', type: 'smallDog', nameEn: 'Test EN', isDeleted: true })
			.expect(400)
	})
	it('rejects stale user edits and stale deletion without changing another edit', async () => {
		const reader = await create(['userGet'])
		const expectedUpdatedAt = reader.body.updatedAt
		await http().put(reader.url).set('Authorization', admin).send({ expectedUpdatedAt }).expect(400)
		await http()
			.put(reader.url)
			.set('Authorization', admin)
			.send({ name: 'New name', expectedUpdatedAt })
			.expect(200)
		await http()
			.put(reader.url)
			.set('Authorization', admin)
			.send({ roles: [], expectedUpdatedAt })
			.expect(409)
		await http()
			.delete(reader.url)
			.query({ expectedUpdatedAt })
			.set('Authorization', admin)
			.expect(409)
		const res = await http().get(reader.url).set('Authorization', reader.token).expect(200)
		expect(res.body).toMatchObject({
			name: 'New name',
			roles: ['userGet'],
			isDeleted: false,
		})
	})
	it('rejects invalid changes', async () => {
		for (const data of [
			{},
			{ roles: null },
			{ roles: ['unknown'] },
			{ roles: ['userGet', 'userGet'] },
			{ password: null },
			{ password: 'short' },
			{ email: null },
			{ isDeleted: true },
		]) {
			await http()
				.put(users + '/' + adminId)
				.set('Authorization', admin)
				.send(data)
				.expect(400)
		}
	})
})
