import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { loginAdmin } from '../login-admin'
import { PrismaService } from '../../src/prisma.service'
import { AppModule } from '../../src/app.module'

describe('Constant (e2e)', () => {
	let app: INestApplication
	let token: string

	beforeAll(async () => {
		const moduleFixture: TestingModule = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()

		app = moduleFixture.createNestApplication()
		app.useGlobalPipes(new ValidationPipe({ whitelist: true }))
		await app.init()

		token = await loginAdmin(app)
		const key = { language: 'ru', type: 'home-page', name: 'main-title' }
		await app.get(PrismaService).constant.upsert({
			where: { language_type_name: key },
			create: { ...key, value: 'Initial title' },
			update: {},
		})
	})

	afterAll(async () => {
		await request(app.getHttpServer())
			.delete('/delete-marked-for-deletion')
			.set('Authorization', `Bearer ${token}`)
		await app.close()
	})

	it('/constants (GET)', async () => {
		const res = await request(app.getHttpServer())
			.get('/constants')
			.expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/constants (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/constants')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'Test constant' })
			.expect(401)
	})

	it('/constants (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/constants`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'Test constant' })
			.expect(401)
	})

	it('/constants (PUT) с корректным токеном', async () => {
		const data = {
			language: 'ru',
			type: 'home-page',
			name: 'main-title',
			value: 'TEST',
		}

		const res = await request(app.getHttpServer())
			.put(`/constants`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})
	it('/constants (PUT) с корректным токеном', async () => {
		const data = {
			language: 'ru',
			type: 'home-page',
			name: 'main-title',
			value: 'МамагруМ',
		}

		const res = await request(app.getHttpServer())
			.put(`/constants`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})
})
