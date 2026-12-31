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
	const ru = { language: 'ru' }
	const breed = { ...ru, name: prefix, type: 'cat' }
	const menu = 'header-navbar-links'
	const item = (name: string) => ({
		...ru,
		name: prefix + name,
		link: '/dogs',
	})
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
		await db.headerNavbarLink.deleteMany({ where })
		await db.vacancy.deleteMany({ where })
		await db.review.deleteMany({ where })
		await db.master.deleteMany({ where })
		await db.value.deleteMany({ where: { title: { startsWith: prefix } } })
		await app.close()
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
	it('accepts a legacy vacancy with no application link', async () => {
		const data = { ...ru, name: prefix + 'job-empty', link: '' }
		const { body } = await post('vacancies', data).expect(201)
		expect(body.link).toBeNull()
		await del('vacancies/' + body.id).expect(200)
		await put('vacancies/' + body.id, { ...data, isDeleted: false }).expect(200)
	})
	it('paginates reviews deterministically on equal dates', async () => {
		for (const suffix of ['a','b']) await post('reviews', { name: prefix + suffix, rating: 5, description: 'test', date: '2099-01-01' }).expect(201)
		const { body } = await get('reviews?limit=1').expect(200)
		expect(body).toHaveLength(1)
		const next = await get('reviews?limit=1&after=' + body[0].id).expect(200)
		expect(next.body[0].id).not.toBe(body[0].id)
		await get('reviews?limit=-1').expect(400)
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
		'values?isDeleted=1',
	])('rejects invalid filter %s', async (path) => {
		await get(path).expect(400)
	})
	it.each([
		['breeds', { ...breed, name: '  ' }],
		['procedures', { ...ru, name: ' ' }],
		['masters', { ...ru, name: ' ' }],
		['values', { ...ru, title: prefix, description: ' ' }],
		['vacancies', { ...item('job'), link: 'javascript:void(0)' }],
		[menu, { ...item('menu'), link: '//other.example' }],
		[
			'reviews',
			{
				name: prefix,
				date: '2026-01-01',
				description: 'test',
				rating: 6,
			},
		],
		['main-slider', { order: 1.5 }],
	] as const)('rejects invalid %s before storage', async (path, data) => {
		await post(path, data).expect(400)
	})
	it('hides deleted rows except from the matching editors and supports restoration', async () => {
		const data = { ...ru, name: prefix + 'hidden' }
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
	it('checks price bounds and relations on create and update', async () => {
		const p = price(50)
		for (const fields of [
			{ time: 0 },
			{ price: -1 },
			{ price: 1.2 },
			{ weight: -1 },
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
		const other = await post('procedures', {
			language: 'en',
			name: prefix + 'en',
		}).expect(201)
		await put('prices/' + body.id, {
			...p,
			procedureId: other.body.id,
		}).expect(400)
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
	it('keeps menu links visible, one level deep and in their language', async () => {
		const parent = (await post(menu, { ...item('parent'), link: null }).expect(201)).body.id
		await post(menu, { ...item('blank'), link: null, parentLinkId: parent }).expect(400)
		const leaf = (await post(menu, item('leaf')).expect(201)).body
		await post(menu, { ...item('leaf-child'), parentLinkId: leaf.id }).expect(400)
		const child = (
			await post(menu, { ...item('child'), parentLinkId: parent }).expect(
				201
			)
		).body.id
		await put(menu + '/' + parent, {
			...item('parent'),
			parentLinkId: parent,
		}).expect(400)
		await put(menu + '/' + parent, {
			...item('parent'),
			parentLinkId: child,
		}).expect(400)
		await del(menu + '/' + child).expect(200)
		const removed = await get(menu + '?isDeleted=true').set('Authorization', admin).expect(200)
		expect(removed.body).toContainEqual(expect.objectContaining({ id: parent,
			sublinks: [expect.objectContaining({ id: child })] }))
		await put(menu + '/' + child, { ...item('child'), isDeleted: false }).expect(200)
		await put(menu + '/' + parent, item('parent')).expect(400)
		await post(menu, { ...item('deep'), parentLinkId: child }).expect(400)
		await post(menu, {
			...item('other'),
			language: 'en',
			parentLinkId: parent,
		}).expect(400)
		expect(
			(await put(menu + '/' + child, item('child')).expect(200)).body
				.parentLinkId
		).toBe(parent)
	})
	it('isolates ordering by language and keeps the unique title on conflict', async () => {
		const create = (key: string, language: string) =>
			post('values', {
				title: prefix + key,
				description: 'text',
				language,
				order: 1,
			})
		const ruRow = (await create('a', 'ru').expect(201)).body
		const enRow = (await create('b', 'en').expect(201)).body
		await create('c', 'ru').expect(201)
		await create('a', 'ru').expect(409)
		expect((await get('values/' + ruRow.id).expect(200)).body.order).toBe(2)
		expect((await get('values/' + enRow.id).expect(200)).body.order).toBe(1)
	})
	it('hides child links while their parent is marked', async () => {
		const parent = (await post(menu, { ...item('hidden-menu'), link: null }).expect(201)).body
		const child = (
			await post(menu, {
				...item('hidden-child'),
				parentLinkId: parent.id,
			}).expect(201)
		).body
		await del(menu + '/' + parent.id).expect(200)
		await get(menu + '/' + child.id).expect(404)
		await put(menu + '/' + parent.id, {
			...{ ...item('hidden-menu'), link: null },
			isDeleted: false,
		}).expect(200)
		await get(menu + '/' + child.id).expect(200)
	})
	it('moves ordered records both ways, handles zero and simultaneous appends', async () => {
		const ids: string[] = []
		try {
			const results = await Promise.all(
				[0, 1, 2].map(() => post('main-slider', {}))
			)
			for (const r of results) ids.push(r.body.id)
			expect(results.map((r) => r.status)).toEqual([201, 201, 201])
			expect(new Set(results.map((r) => r.body.order)).size).toBe(3)
			const rows = async () =>
				(await get('main-slider')).body.filter((r: { id: string }) =>
					ids.includes(r.id)
				)
			const [a, b, c] = await rows()
			await put('main-slider/' + a.id, { order: String(c.order) }).expect(
				200
			)
			expect((await rows()).map((r: { id: string }) => r.id)).toEqual([
				b.id,
				c.id,
				a.id,
			])
			await put('main-slider/' + a.id, { order: '0' }).expect(200)
			expect((await rows())[0]).toMatchObject({ id: a.id, order: 0 })
		} finally {
			await db.mainSlider.deleteMany({
				where: { id: { in: ids.filter(Boolean) } },
			})
		}
	})
	it('returns 404 for absent reviews and handles valid dates', async () => {
		const data = {
			name: prefix,
			rating: '5',
			description: 'text',
			date: '2026-12-01',
		}
		await del('reviews/missing').expect(404)
		await put('reviews/missing', data).expect(404)
		const { body } = await post('reviews', data).expect(201)
		expect(body.rating).toBe(5)
		await del('reviews/' + body.id).expect(200)
		await get('reviews/' + body.id).expect(404)
	})
})
