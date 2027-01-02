import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Role } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { hash } from 'argon2'
import request from 'supertest'
import { constantNames } from '../../src/entities/constant/utils/constant.types'
import { loginAdmin } from '../login-admin'
import { PrismaService } from '../../src/prisma.service'
import { configureApp } from '../../src/configure-app'
import { AppModule } from '../../src/app.module'

describe('Constant API', () => {
	let app: INestApplication, db: PrismaService, admin: string
	const url = '/api/constants'
	const key = { type: 'home-page', name: 'main-title' }
	const row = { ...key, value: 'Первый', valueEn: 'First' }
	const http = () => request(app.getHttpServer())
	const ids: string[] = []
	async function editor(role: Role) {
		const email = randomUUID() + '@example.test',
			password = randomUUID()
		const user = await db.user.create({
			data: { email, password: await hash(password), roles: [role] },
		})
		ids.push(user.id)
		const { body } = await http()
			.post('/api/auth/login')
			.send({ email, password })
			.expect(201)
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
	})
	afterAll(async () => {
		await db.user.deleteMany({ where: { id: { in: ids } } })
		await app.close()
	})
	it('validates filters and requires the complete key for deletion', async () => {
		for (const filter of [
			{ language: 'fr' },
			{ type: 'unknown' },
			{ name: 'unknown' },
			{ name: ['title', 'rating'] },
			{ type: 'reviews', name: 'main-title' },
		]) {
			await http().get(url).query(filter).expect(400)
		}
		await http()
			.delete(url)
			.set('Authorization', admin)
			.query({ language: 'ru' })
			.expect(400)
	})
	it('rejects invalid keys and values before writing', async () => {
		for (const data of [
			{ ...row, value: '  ' },
			{ ...row, value: 42 },
			{ ...row, type: 'reviews' },
			{ ...row, name: 'rating' },
			{ ...row, valueEn: ' ' }, { ...row, valueEn: undefined },
		]) {
			await http().post(url).set('Authorization', admin).send(data).expect(400)
		}
	})
	it('logs a studio override as an edit and preserves prior values across a reset', async () => {
		const studio = async () => (await http().get(url + '/studio').expect(200)).body
		const defaults = await studio()
		expect(defaults.map((r: { name: string }) => r.name).sort()).toEqual([...constantNames.studio].sort())
		const label = { type: 'studio', name: 'booking-note' }
		const current = async () => (await studio()).find((r: { name: string }) => r.name === label.name)
		const original = await current()
		expect(original).toMatchObject({ updatedAt: null, value: original.defaultValue, valueEn: original.defaultValueEn })
		const data = { ...label, value: 'Запись', valueEn: 'Book' }
		await http().post(url).set('Authorization', admin).send(label).expect(400)
		await http().post(url).set('Authorization', admin).send({ ...data, type: 'home-page' }).expect(400)
		const created = await http().post(url).set('Authorization', admin).send(data).expect(201)
		expect(await current()).toEqual({ ...original, value: data.value, valueEn: data.valueEn, updatedAt: created.body.updatedAt })
		const where = { entity: 'constant', objectId: 'studio/booking-note' }
		const changes = await db.changeHistory.findFirstOrThrow({ where, orderBy: { id: 'desc' } })
		expect(changes).toMatchObject({
			action: 'update', actorId: expect.any(String),
			changes: { value: { before: expect.any(String), after: 'Запись' }, value_en: { before: expect.any(String), after: 'Book' } },
		})
		for (const [language, value] of [['ru', data.value], ['en', data.valueEn]]) {
			const { body } = await http().get(url).query({ ...label, language }).expect(200)
			expect(body).toEqual([expect.objectContaining({ ...label, value })])
		}
		await http().delete(url).set('Authorization', admin).query({ ...label, expectedUpdatedAt: created.body.updatedAt }).expect(200)
		expect(await current()).toEqual(original)
		expect(await db.changeHistory.findMany({ where, orderBy: { id: 'desc' }, take: 2 })).toMatchObject([
			{ action: 'delete', changes: { value: { before: 'Запись', after: expect.any(String) } } },
			changes,
		])
		const saved = await http().post(url).set('Authorization', admin)
			.send({ ...data, valueEn: original.defaultValueEn }).expect(201)
		const again = await db.changeHistory.findFirstOrThrow({ where, orderBy: { id: 'desc' } })
		expect(again.action).toBe('update')
		expect(again.changes).not.toHaveProperty('value_en')
		await http().delete(url).set('Authorization', admin).query({ ...label, expectedUpdatedAt: saved.body.updatedAt }).expect(200)
	})
	it('stores one exact HTTPS address per messenger, including query and fragment, with versioned clearing', async () => {
		const type = 'messenger'
		const key = { type, name: 'max' }
		const rows = (await http().get(url).query({ type }).expect(200)).body
		expect(rows).toMatchObject([
			{ name: 'max', value: '', valueEn: null },
			{ name: 'telegram', value: 'https://t.me/mamagroom', valueEn: null },
			{ name: 'whatsapp', value: 'https://wa.me/79164842727', valueEn: null },
		])
		const token = await editor('constantPut')
		const value = 'https://example.test/a%2Fb?msg=%D0%90&x=1&x=2#Part'
		const draft = { ...key, value, expectedUpdatedAt: rows[0].updatedAt }
		await http().put(url).send(draft).expect(401)
		await http().put(url).set('Authorization', await editor('constantPost')).send(draft).expect(403)
		await http().delete(url).set('Authorization', admin).query({ ...key, expectedUpdatedAt: rows[0].updatedAt }).expect(400)
		await http().post(url).set('Authorization', admin).send({ ...key, value }).expect(400)
		for (const bad of [' ', 'javascript:alert(1)', 'http://example.test', '//example.test', 'https://', 'https://a@b.test', 'https://a.test/ a', 'https://a.test/\n', 'https://a.test/' + 'a'.repeat(2048)]) {
			await http().put(url).set('Authorization', token).send({ ...draft, value: bad }).expect(400)
		}
		await http().put(url).set('Authorization', token).send({ ...draft, valueEn: value }).expect(400)
		const result = await http().put(url).set('Authorization', token).send(draft).expect(200)
		expect(result.body).toMatchObject({ value, valueEn: null })
		for (const language of ['ru', 'en']) {
			expect((await http().get(url).query({ ...key, language })).body).toMatchObject([{ value }])
		}
		await http().put(url).set('Authorization', token).send({ ...draft, value: '' }).expect(409)
		await http().put(url).set('Authorization', token)
			.send({ ...key, value: '', expectedUpdatedAt: result.body.updatedAt }).expect(200)
		expect(await db.changeHistory.findFirstOrThrow({
			where: { entity: 'constant', objectId: 'messenger/max' }, orderBy: { id: 'desc' },
		})).toMatchObject({ action: 'update', changes: { value: { before: value, after: '' } } })
	})
	it('checks review scores, fractions and whole counts', async () => {
		for (const [name, value] of [
			['rating', '5.1'],
			['clean-rating', '80'],
			['personal-rating', '-1'],
			['amount', '1.5'],
			['personal-amount', '1e2'],
			['clean-amount', 'NaN'],
		]) {
			await http()
				.put(url)
				.set('Authorization', admin)
				.send({ ...key, type: 'reviews', name, value })
				.expect(400)
		}
		for (const [name, value] of [
			['rating', '4.9'],
			['clean-rating', '0.8'],
			['amount', '0'],
		]) {
			const dimensions = { ...key, type: 'reviews', name }
			const created = await http()
				.post(url)
				.set('Authorization', admin)
				.send({ ...dimensions, value })
				.expect(201)
			await http()
				.delete(url)
				.set('Authorization', admin)
				.query({ ...dimensions, expectedUpdatedAt: created.body.updatedAt })
				.expect(200)
		}
	})
	it('requires a session for writes', async () => {
		await http().post(url).send(row).expect(401)
		await http().put(url).send(row).expect(401)
		await http().delete(url).query(key).expect(401)
	})
	it('supports first publish, atomic translations, editing, deletion and recreation', async () => {
		const creator = await editor('constantPost'),
			editorToken = await editor('constantPut'),
			remover = await editor('constantDelete')
		await http().get(url).query(key).expect(200, [])
		await http()
			.put(url)
			.set('Authorization', editorToken)
			.send({ ...row, expectedUpdatedAt: new Date().toISOString() })
			.expect(409)
		await http()
			.post(url)
			.set('Authorization', editorToken)
			.send(row)
			.expect(403)
		const results = await Promise.all(
			[1, 2].map(() => http().post(url).set('Authorization', creator).send(row))
		)
		expect(results.map((r) => r.status).sort()).toEqual([201, 409])
		await http().put(url).set('Authorization', creator).send(row).expect(403)
		await http()
			.delete(url)
			.set('Authorization', editorToken)
			.query(key)
			.expect(403)
		const version = results.find(r => r.status === 201)!.body.updatedAt
		const draft = { ...row, value: 'Второй', valueEn: 'Second', expectedUpdatedAt: version }
		const updated = await http().put(url).set('Authorization', editorToken).send(draft).expect(200)
		await http().put(url).set('Authorization', editorToken).send({ ...draft, valueEn: 'Lost' }).expect(409)
		for (const [language, value] of [['ru', 'Второй'], ['en', 'Second']]) {
			expect((await http().get(url).query({ ...key, language })).body).toMatchObject([
				{ ...key, value, updatedAt: updated.body.updatedAt },
			])
		}
		await http().delete(url).set('Authorization', remover).query({ ...key, expectedUpdatedAt: version }).expect(409)
		await http().delete(url).set('Authorization', remover)
			.query({ ...key, expectedUpdatedAt: updated.body.updatedAt }).expect(200)
		await http().get(url).query(key).expect(200, [])
		const recreated = await http().post(url).set('Authorization', creator).send(row).expect(201)
		await http().delete(url).set('Authorization', admin)
			.query({ ...key, expectedUpdatedAt: recreated.body.updatedAt }).expect(200)
	})
})
