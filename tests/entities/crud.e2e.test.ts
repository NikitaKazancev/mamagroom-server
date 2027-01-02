import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { randomUUID } from 'node:crypto'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { PrismaService } from '../../src/prisma.service'
import { loginAdmin } from '../login-admin'

describe('Public catalog and editing', () => {
	let app: INestApplication,
		db: PrismaService,
		admin: string,
		breedId: string,
		procedureId: string
	const http = () => request(app.getHttpServer())
	const post = (path: string, data: object) =>
		http()
			.post('/api/' + path)
			.set('Authorization', admin)
			.send(data)
	const put = (path: string, data: object) =>
		http()
			.put('/api/' + path)
			.set('Authorization', admin)
			.send(data)
	const del = (path: string) =>
		http()
			.delete('/api/' + path)
			.set('Authorization', admin)
	const get = (path: string) => http().get('/api/' + path)
	const prefix = randomUUID()
	const ru = { nameEn: prefix + ' EN' }
	const breed = { ...ru, name: prefix, type: 'cat' }
	const price = (time: number) => ({ breedId, procedureId, price: 200, time })
	beforeAll(async () => {
		const mod = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()
		app = mod.createNestApplication()
		configureApp(app)
		await app.init()
		db = app.get(PrismaService)
		admin = 'Bearer ' + (await loginAdmin(app, '/api'))
		breedId = (await post('breeds', breed).expect(201)).body.id
		procedureId = (
			await post('procedures', { ...ru, name: prefix }).expect(201)
		).body.id
	})
	afterAll(async () => {
		const where = { name: { startsWith: prefix } }
		await db.breed.deleteMany({ where })
		await db.procedure.deleteMany({ where })
		await app.close()
	})
	it('keeps authenticated catalog responses private, including session errors', async () => {
		await get('breeds').set('Authorization', admin).expect(200).expect('Cache-Control', /no-store/)
		await get('breeds').set('Authorization', 'Bearer expired').expect(401).expect('Cache-Control', /no-store/)
	})
	it.each(['prices', 'procedures', 'breeds'])('checks the displayed revision before hiding %s', async path => {
		const fields = path === 'prices' ? price(77) : { name: prefix + path, nameEn: prefix + path, ...(path === 'breeds' ? { type: 'smallDog' } : {}) }
		const first = (await post(path, fields).expect(201)).body
		const url = path + '/' + first.id
		const latest = (await put(url, { ...fields, expectedUpdatedAt: first.updatedAt }).expect(200)).body
		await del(url).query({ expectedUpdatedAt: first.updatedAt }).expect(409).expect(({ body }) => {
			expect(body.code).toBe('STALE_RECORD')
		})
		await del(url).query({ expectedUpdatedAt: '2026-W12' }).expect(400)
		await get(url).expect(200)
		const mark = () => del(url).query({ expectedUpdatedAt: latest.updatedAt })
		const marked = (await mark().expect(200)).body
		await mark().expect(409)
		await put(url + '/restore', { expectedUpdatedAt: marked.updatedAt }).expect(200)
		await mark().expect(409)
		await get(url).expect(200)
		if (path === 'prices') await db.price.delete({ where: { id: first.id } })
	})
	it('rejects stale drafts and restores only the persisted record', async () => {
		const url = 'breeds/' + breedId
		const old = (await get(url)).body.updatedAt
		await put(url, { ...breed, expectedUpdatedAt: old }).expect(200)
		await put(url, { ...breed, expectedUpdatedAt: old }).expect(409)
		const marked = (await del(url)).body
		await put(url, { ...breed, isDeleted: false, expectedUpdatedAt: old }).expect(409)
		await get(url).expect(404)
		await put(url + '/restore', { expectedUpdatedAt: marked.updatedAt, name: 'discard' }).expect(200)
		expect((await get(url)).body.name).toBe(breed.name)
	})
	it('edits both translations together and keeps just one tariff across languages', async () => {
		const url = 'breeds/' + breedId
		const old = (await get(url)).body.updatedAt
		await put(url, { ...breed, nameEn: ' ', expectedUpdatedAt: old }).expect(400)
		const next = { ...breed, nameEn: prefix + ' new' }
		await put(url, { ...next, expectedUpdatedAt: old }).expect(200)
		await put(url, { ...breed, expectedUpdatedAt: old }).expect(409)
		const first = (await get(url + '?language=ru')).body
		expect((await get(url + '?language=en')).body).toMatchObject({
			id: breedId, name: next.nameEn, updatedAt: first.updatedAt, type: first.type,
		})
		const tier = (await post('prices', price(67)).expect(201)).body
		await put('prices/' + tier.id, { ...price(67), price: 350, expectedUpdatedAt: tier.updatedAt }).expect(200)
		for (const language of ['ru', 'en']) {
			const rows = (await get('prices?language=' + language + '&breedId=' + breedId)).body
			expect(rows).toMatchObject([{ id: tier.id, price: 350, procedure: {
				id: procedureId, name: language === 'ru' ? prefix : ru.nameEn,
			} }])
		}
		await db.price.delete({ where: { id: tier.id } })
	})
	it('includes cats without type and distinguishes dogs', async () => {
		for (const [query, visible] of [
			['', true],
			['?type=cats', true],
			['?type=dogs', false],
		] as const) {
			const { body } = await get('breeds' + query).expect(200)
			expect(body.some((row: { id: string }) => row.id === breedId)).toBe(
				visible
			)
		}
	})
	it.each([
		'breeds?type=cat',
		'procedures?language=de',
		'prices?time=',
		'prices?weight=Infinity',
		'prices?breedId=a&breedId=b',
		'procedures?isDeleted=1',
	])('rejects invalid filter %s', async (path) => {
		await get(path).expect(400)
	})
	it.each([
		['breeds', { ...breed, name: '  ' }],
		['procedures', { ...ru, name: ' ' }],
	] as const)('rejects invalid %s before storage', async (path, data) => {
		await post(path, data).expect(400)
	})
	it('hides deleted rows except from the matching editors and supports restoration', async () => {
		const data = { nameEn: prefix + ' hidden', name: prefix + 'hidden' }
		const { body } = await post('procedures', data).expect(201)
		const path = 'procedures/' + body.id
		await del(path).expect(200)
		await get(path).expect(404)
		expect((await get('procedures')).body).not.toContainEqual(
			expect.objectContaining({ id: body.id })
		)
		await get('procedures?isDeleted=true').expect(403)
		await get(path).set('Authorization', admin).expect(200)
		const credentials = {
			email: prefix + '@example.test',
			password: randomUUID(),
		}
		const user = await post('users', {
			...credentials,
			roles: ['breedPut'],
		}).expect(201)
		try {
			const login = await http()
				.post('/api/auth/login')
				.send(credentials)
				.expect(201)
			await get(path)
				.set('Authorization', 'Bearer ' + login.body.token)
				.expect(404)
			await get('procedures?isDeleted=true')
				.set('Authorization', 'Bearer ' + login.body.token)
				.expect(403)
		} finally {
			await db.user.delete({ where: { id: user.body.id } })
		}
		await put(path, { ...data, isDeleted: false }).expect(200)
		await get(path).expect(200)
	})
	it('deduplicates dimensions under concurrent writes and allows distinct weights', async () => {
		const results = await Promise.all([
			post('prices', price(41)),
			post('prices', { ...price(41), price: 300 }),
		])
		expect(results.map((r) => r.status).sort()).toEqual([201, 409])
		const { body } = await post('prices', {
			...price(41),
			weight: 5,
		}).expect(201)
		await put('prices/' + body.id, { ...price(41), weight: null }).expect(
			409
		)
		await get('prices/' + body.id).expect(200)
	})
	it('keeps minimum prices, weight brackets and billing intervals independent of visit duration', async () => {
		const tier = { ...price(150), priceFrom: true, weight: 6, maxWeight: 11, billingMinutes: 15 }
		const { body } = await post('prices', tier).expect(201)
		expect(body).toMatchObject(tier)
		await post('prices', tier).expect(409)
		await put('prices/' + body.id, { ...price(150), weight: 12 }).expect(400)
		const saved = await put('prices/' + body.id, {
			...price(150), weight: null, maxWeight: 6, billingMinutes: null, priceFrom: false,
		}).expect(200)
		expect(saved.body).toMatchObject({ weight: null, maxWeight: 6, billingMinutes: null, priceFrom: false })
	})
	it('stores one booking link per tariff, preserves omitted links and accepts explicit removal', async () => {
		const data = price(117)
		const bookingUrl = 'https://dkd.su/544725/s/8767722'
		const { body } = await post('prices', { ...data, bookingUrl }).expect(201)
		const path = 'prices/' + body.id
		expect(body.bookingUrl).toBe(bookingUrl)
		await http().put('/api/' + path).send({ ...data, bookingUrl: null }).expect(401)
		await put(path, { ...data, bookingUrl: 'javascript:alert(1)' }).expect(400)
		expect((await put(path, data).expect(200)).body.bookingUrl).toBe(bookingUrl)
		const changed = 'https://dkd.su/544725/s/17155521'
		await put(path, { ...data, bookingUrl: changed }).expect(200)
		for (const language of ['ru', 'en'])
			expect((await get(path + '?language=' + language)).body.bookingUrl).toBe(changed)
		await put(path, { ...data, bookingUrl: null }).expect(200)
		expect((await db.price.findUniqueOrThrow({ where: { id: body.id } })).bookingUrl).toBeNull()
		await db.price.delete({ where: { id: body.id } })
	})
	it('checks price bounds and relations on create and update', async () => {
		const p = price(50)
		for (const fields of [
			{ time: 0 },
			{ price: -1 },
			{ price: 1.2 },
			{ weight: -1 },
			{ priceFrom: 'false' },
			{ priceFrom: null },
			{ maxWeight: 0 },
			{ weight: 6, maxWeight: 6 },
			{ billingMinutes: 0 },
			{ billingMinutes: 0.5 },
			{ bookingUrl: 'https://dkd.su/544726/s/123' },
			{ bookingUrl: 'https://dkd.su/544725/s/0' },
			{ bookingUrl: 'https://dkd.su/544725/s/123?next=1' },
			{ bookingUrl: 'https://dkd.su.example.com/544725/s/123' },
			{ bookingUrl: 123 },
			{ maxPrice: 10 },
			{ price: true },
			{ price: '' },
		])
			await post('prices', { ...p, ...fields }).expect(400)
		const { body } = await post('prices', {
			...p,
			weight: '',
			maxPrice: '',
			time: '50',
		}).expect(201)
		expect(body).toMatchObject({ weight: null, maxPrice: null, time: 50 })
		await put('prices/' + body.id, { ...p, breedId: 'missing' }).expect(404)
		await post('procedures', { name: prefix + 'incomplete', language: 'en' }).expect(400)
		await del('procedures/' + procedureId).expect(200)
		try {
			await post('prices', price(51)).expect(404)
			await get('prices/' + body.id).expect(404)
			await get('prices?breedId=' + breedId).expect(200, [])
		} finally {
			await put('procedures/' + procedureId, {
				...ru,
				name: prefix,
				isDeleted: false,
			}).expect(200)
		}
	})
 it.each(['header-navbar-links','main-slider','masters','reviews','vacancies','values'])('retires %s', async path=>{await get(path).expect(404)})
})
