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
import { inventory } from '../../src/file/inventory'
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
	it('requires an initial pair and permits independent replacements with revision checks', async () => {
		const breed = await db.breed.create({ data: { name: randomUUID(), nameEn: randomUUID() } })
		const url = '/api/breeds/' + breed.id + '/work'
		const square = await sharp(webp).resize(320, 320).webp().toBuffer()
		const form = () =>
			http()
				.put(url)
				.set('Authorization', admin)
				.field('expectedUpdatedAt', breed.updatedAt.toISOString())
				.field('workText', 'Оставили ушки')
				.field('workTextEn', 'Kept the ears')
		const pair = () =>
			form().attach('before', square, 'before.webp').attach('after', square, 'after.webp')
		try {
			await http().put(url).expect(401)
			await form().attach('before', webp, 'first.webp').expect(400)
			await form().attach('before', webp, 'a.webp').attach('after', square, 'b.webp').expect(400)
			await form()
				.attach('before', square, 'a.webp')
				.attach('after', Buffer.from('bad'), 'b.png')
				.expect(415)
			expect(await readdir(join(root, 'breeds'))).toHaveLength(0)
			const { body } = await pair().expect(200)
			expect(await db.changeHistory.findFirst({ where: { entity: 'breed', objectId: breed.id, action: 'update' } }))
				.toMatchObject({ actorId: expect.any(String), changes: { before_image: { after: expect.any(String) } } })
			expect(body.beforeImage).toMatch(/^\/static\/breeds\/[a-f0-9-]+\.webp$/)
			expect(body.beforeImage).not.toEqual(body.afterImage)
			const file = body.beforeImage.replace('/static/', '')
			expect((await inventory(db, join(root, 'offline'))).missing).toContain(file)
			expect((await inventory(db, root)).missing).not.toContain(file)
			expect((await inventory(db, root)).candidates).not.toContain(file)
			expect(
				(
					await http()
						.get('/api/breeds/' + breed.id)
						.expect(200)
				).body
			).toMatchObject({ afterImage: body.afterImage, workText: 'Оставили ушки' })
			expect((await http().get('/api/breeds/' + breed.id + '?language=en')).body).toMatchObject({
				workText: 'Kept the ears', beforeImage: body.beforeImage, afterImage: body.afterImage,
			})
			await pair().expect(409)
			expect(await readdir(join(root, 'breeds'))).toHaveLength(2)
			const updated = await http()
				.put(url)
				.set('Authorization', admin)
				.send({
					expectedUpdatedAt: body.updatedAt,
					workTitle: 'Груминг',
					workTitleEn: 'Grooming', workTextEn: 'Note',
					workText: 'Описание',
				})
				.expect(200)
			expect(updated.body.beforeImage).toBe(body.beforeImage)
			const replace = (version: string, side: 'before' | 'after') =>
				http().put(url).set('Authorization', admin)
					.field('expectedUpdatedAt', version)
					.field('workText', 'Описание')
					.field('workTextEn', 'Note')
					.attach(side, square, 'new.webp')
			const first = (await replace(updated.body.updatedAt, 'before').expect(200)).body
			expect(first.beforeImage).not.toEqual(body.beforeImage)
			expect(first.afterImage).toBe(body.afterImage)
			await replace(updated.body.updatedAt, 'after').expect(409)
			expect(await readdir(join(root, 'breeds'))).toHaveLength(3)
			const second = (await replace(first.updatedAt, 'after').expect(200)).body
			expect(second.beforeImage).toBe(first.beforeImage)
			expect(second.afterImage).not.toEqual(first.afterImage)
			const last = await db.changeHistory.findFirst({
				where: { entity: 'breed', objectId: breed.id }, orderBy: { id: 'desc' },
			})
			expect(Object.keys(last!.changes!)).toEqual(['after_image'])
			const textOnly = { expectedUpdatedAt: second.updatedAt, workText: 'Уход' }
			await http().put(url).set('Authorization', admin).send(textOnly).expect(400)
			const rules = { ...textOnly, workTextEn: 'Care' }
			await http().put(url).send(rules).expect(401)
			const edited = await http().put(url).set('Authorization', admin).send(rules).expect(200)
			expect(edited.body).toMatchObject({ workText: 'Уход', workTextEn: 'Care', beforeImage: first.beforeImage, afterImage: second.afterImage })
			await http().put(url).set('Authorization', admin).send(rules).expect(409)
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
		expect(await db.changeHistory.findFirst({ where: { entity: 'background' }, orderBy: { id: 'desc' } }))
			.toMatchObject({ actorId: expect.any(String), changes: { image: { before: first.body.fileUrl, after: next.body.fileUrl } } })
		expect(next.body.fileUrl).not.toBe(first.body.fileUrl)
		await http().get(url).query(key).expect(200, next.body)
		expect((await readdir(folder())).sort()).toEqual([
			'main-bg-current.webp',
			'main-bg-seed.webp',
		])
	})

})
