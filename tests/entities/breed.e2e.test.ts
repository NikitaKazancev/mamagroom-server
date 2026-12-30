import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { loginAdmin } from '../login-admin'
import { AppModule } from '../../src/app.module'

describe('Breed (e2e)', () => {
	let app: INestApplication
	let token: string
	let id: string

	beforeAll(async () => {
		const moduleFixture: TestingModule = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()

		app = moduleFixture.createNestApplication()
		app.useGlobalPipes(new ValidationPipe({ whitelist: true }))
		await app.init()

		token = await loginAdmin(app)
	})

	afterAll(async () => {
		await request(app.getHttpServer())
			.delete('/delete-marked-for-deletion')
			.set('Authorization', `Bearer ${token}`)
		await app.close()
	})

	it('/breeds (GET)', async () => {
		const res = await request(app.getHttpServer()).get('/breeds').expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/breeds (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/breeds')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/breeds (POST) с корректным токеном', async () => {
		const data = { name: 'TEST', type: 'bigDog', language: 'ru' }

		const res = await request(app.getHttpServer())
			.post('/breeds')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/breeds/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/breeds/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/breeds/id (PUT) с корректным токеном', async () => {
		const data = { name: 'TEST 2', type: 'smallDog', language: 'en' }

		const res = await request(app.getHttpServer())
			.put(`/breeds/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/breeds/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/breeds/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/breeds/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/breeds/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
