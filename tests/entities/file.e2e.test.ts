import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import request from 'supertest'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { IMAGE_ROOT, MAX_IMAGE_BYTES, PAGES } from '../../src/file/utils/file.constants'
import { imageUrl } from '../../src/file/utils/file.functions'
import { PrismaService } from '../../src/prisma.service'
import { loginAdmin } from '../login-admin'

describe('Images', () => {
	let root: string, app: INestApplication, admin: string, webp: Buffer, db: PrismaService
	const http = () => request(app.getHttpServer())
	const url = '/api/files'
	const bg = url + '/pages/home/main-bg'
	const key = { path: 'pages/home', name: 'main-bg' }
	const folder = () => join(root, 'pages/home')
	const upload = (data: Buffer) =>
		http().post(bg).set('Authorization', admin).attach('file', data, 'photo.webp')

	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), 'mg-images-'))
		const mod = await Test.createTestingModule({ imports: [AppModule] })
			.overrideProvider(IMAGE_ROOT)
			.useValue(root)
			.compile()
		app = mod.createNestApplication()
		configureApp(app)
		await app.init()
		db = app.get(PrismaService)
		admin = 'Bearer ' + (await loginAdmin(app, '/api'))
		webp = await readFile('prisma/fixtures/dogs.webp')
	})
	afterAll(async () => {
		await app.close()
		await rm(root, { recursive: true, force: true })
	})
	it('publishes the two photos together and rejects incomplete or stale work', async () => {
		const breed = await db.breed.create({ data: { name: randomUUID() } })
		const url = '/api/breeds/' + breed.id + '/work'
		const form = () =>
			http()
				.put(url)
				.set('Authorization', admin)
				.field('expectedUpdatedAt', breed.updatedAt.toISOString())
				.field('workTitle', 'Стрижка')
				.field('workText', 'Оставили ушки')
		const pair = () =>
			form().attach('before', webp, 'before.webp').attach('after', webp, 'after.webp')
		try {
			await http().put(url).expect(401)
			await form().attach('before', webp, 'first.webp').expect(400)
			await form()
				.attach('before', webp, 'a.webp')
				.attach('after', Buffer.from('bad'), 'b.png')
				.expect(415)
			expect(await readdir(join(root, 'breeds'))).toHaveLength(0)
			const { body } = await pair().expect(200)
			expect(body.beforeImage).toMatch(/^\/static\/breeds\/[a-f0-9-]+\.webp$/)
			expect(body.beforeImage).not.toEqual(body.afterImage)
			expect(
				(
					await http()
						.get('/api/breeds/' + breed.id)
						.expect(200)
				).body
			).toMatchObject({ afterImage: body.afterImage, workTitle: 'Стрижка' })
			await pair().expect(409)
			expect(await readdir(join(root, 'breeds'))).toHaveLength(2)
			const updated = await http()
				.put(url)
				.set('Authorization', admin)
				.send({
					expectedUpdatedAt: body.updatedAt,
					workTitle: 'Груминг',
					workText: 'Описание',
				})
				.expect(200)
			expect(updated.body.beforeImage).toBe(body.beforeImage)
			const clear = await http()
				.put(url + '/clear')
				.set('Authorization', admin)
				.send({ expectedUpdatedAt: updated.body.updatedAt })
				.expect(200)
			expect(clear.body).toMatchObject({
				beforeImage: null,
				afterImage: null,
				workTitle: null,
				workText: null,
			})
		} finally {
			await db.breed.delete({ where: { id: breed.id } })
			await rm(join(root, 'breeds'), { recursive: true, force: true })
		}
	})
	it('resolves both seed formats and missing images without bogus URLs', () => {
		expect(imageUrl('masters', null)).toBeNull()
		expect(imageUrl('values', 'image-not-found.png')).toBeNull()
		for (const path of ['seed.webp', '/static/main-slider/seed.webp'])
			expect(imageUrl('main-slider', path)).toBe('/static/main-slider/seed.webp')
	})
	it('restricts background queries to known pages and names', async () => {
		for (const page of PAGES)
			await http()
				.get(url)
				.query({ ...key, path: 'pages/' + page })
				.expect(200, { fileUrl: null })
		for (const query of [
			{},
			{ path: 'pages/home' },
			{ ...key, path: 'masters' },
			{ ...key, name: 'other' },
		])
			await http().get(url).query(query).expect(400)
		await http()
			.post(url + '/pages/unknown/main-bg')
			.set('Authorization', admin)
			.attach('file', webp, 'photo.webp')
			.expect(400)
	})
	it('requires a valid session and role', async () => {
		await http().post(bg).expect(401)
		const { body } = await http()
			.post('/api/auth/register')
			.send({ email: randomUUID() + '@example.test', password: randomUUID() })
			.expect(201)
		try {
			await http()
				.post(bg)
				.set('Authorization', 'Bearer ' + body.token)
				.expect(403)
		} finally {
			await db.user.delete({ where: { id: body.id } })
		}
	})
	it('rejects empty, incorrect, corrupt and oversized uploads without touching storage', async () => {
		await http().post(bg).set('Authorization', admin).expect(400)
		await upload(Buffer.from('not an image')).expect(415)
		await upload(webp.subarray(0, 20)).expect(400)
		await upload(Buffer.alloc(MAX_IMAGE_BYTES + 1)).expect(413)
		expect(await readdir(root)).toEqual([])
	})
	it('resolves legacy files, replaces the background atomically and preserves it on failure', async () => {
		await mkdir(folder(), { recursive: true })
		await writeFile(join(folder(), 'main-bg-seed.webp'), webp)
		await http()
			.get(url)
			.query(key)
			.expect(200, { fileUrl: '/static/pages/home/main-bg-seed.webp' })
		const png = await sharp(webp).resize(60).png().toBuffer()
		const first = await upload(png).expect(201)
		expect(first.body.fileUrl).toMatch(
			/^\/static\/pages\/home\/main-bg-current\.webp\?v=\d+$/
		)
		const saved = join(folder(), 'main-bg-current.webp')
		expect((await sharp(await readFile(saved)).metadata()).format).toBe('webp')
		await upload(Buffer.from('invalid')).expect(415)
		await http().get(url).query(key).expect(200, first.body)
		const next = await upload(webp).expect(201)
		expect(next.body.fileUrl).not.toBe(first.body.fileUrl)
		await http().get(url).query(key).expect(200, next.body)
		expect((await readdir(folder())).sort()).toEqual([
			'main-bg-current.webp',
			'main-bg-seed.webp',
		])
	})
	it('round trips slide and value images and rejects invalid replacements', async () => {
		for (const [route, fields, table] of [
			['main-slider', { order: '5' }, 'slide'],
			['values', { title: randomUUID(), language: 'en', description: 'Example' }, 'value'],
		] as const) {
			const path = '/api/' + route
			const { body } = await http()
				.post(path)
				.set('Authorization', admin)
				.field({ ...fields })
				.attach('file', webp, 'dogs.webp')
				.expect(201)
			try {
				expect(body.imageName.startsWith('/static/' + route + '/')).toBe(true)
				await http()
					.put(path + '/' + body.id)
					.set('Authorization', admin)
					.field({ ...fields })
					.attach('file', Buffer.from('bad'), 'broken.jpg')
					.expect(415)
				expect(
					(
						await http()
							.get(path + '/' + body.id)
							.expect(200)
					).body.imageName
				).toBe(body.imageName)
			} finally {
				const where = { id: body.id }
				if (table === 'slide') await db.mainSlider.delete({ where })
				else await db.value.delete({ where })
			}
		}
	})
	it('keeps entity URLs consistent, cleans failed uploads and preserves photos on edits', async () => {
		const name = randomUUID()
		const add = () =>
			http()
				.post('/api/masters')
				.set('Authorization', admin)
				.field('language', 'ru')
				.field('name', name)
				.attach('file', webp, 'original.webp')
		await http()
			.post('/api/masters')
			.set('Authorization', admin)
			.field('name', name)
			.attach('file', webp, 'original.webp')
			.expect(400)
		const { body } = await add().expect(201)
		const path = '/api/masters/' + body.id
		try {
			expect(body.imageName).toMatch(/^\/static\/masters\/[a-f0-9-]+\.webp$/)
			await http()
				.put('/api/masters/missing')
				.set('Authorization', admin)
				.field('language', 'ru')
				.field('name', name)
				.attach('file', webp, 'missing.webp')
				.expect(404)
			expect(await readdir(join(root, 'masters'))).toHaveLength(1)
			const update = await http()
				.put(path)
				.set('Authorization', admin)
				.send({ language: 'ru', name, imageName: 'ignored.png' })
				.expect(200)
			expect(update.body.imageName).toBe(body.imageName)
			const replaced = await http()
				.put(path)
				.set('Authorization', admin)
				.field('name', name)
				.field('language', 'ru')
				.attach('file', webp, 'new.webp')
				.expect(200)
			expect(replaced.body.imageName).not.toBe(body.imageName)
			const marked = await http().delete(path).set('Authorization', admin).expect(200)
			expect(marked.body.imageName).toBe(replaced.body.imageName)
			expect(await readdir(join(root, 'masters'))).toHaveLength(2)
		} finally {
			await db.master.delete({ where: { id: body.id } })
		}
	})
})
