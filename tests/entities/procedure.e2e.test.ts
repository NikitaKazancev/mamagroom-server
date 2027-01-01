import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp, purge } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('Procedure (e2e)', () => {
	let app: INestApplication
	let token: string
	let id: string

	beforeAll(async () => {
		app = await testApp()

		token = await loginAdmin(app, '/api')
	})

	afterAll(async () => {
		await purge(app, 'Bearer ' + token)
		await app.close()
	})

	it('/procedures (GET)', async () => {
		const res = await request(app.getHttpServer())
			.get('/api/procedures')
			.expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/procedures (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/procedures')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/procedures (POST) с корректным токеном', async () => {
		const data = {
			name: 'TEST',
			description: 'cool procedure',
			nameEn: 'Test EN',
		}

		const res = await request(app.getHttpServer())
			.post('/api/procedures')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/procedures/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/procedures/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/procedures/id (PUT) с корректным токеном', async () => {
		const data = {
			name: 'TEST 2',
			description: 'great procedure',
			nameEn: 'Test 2 EN',
		}

		const res = await request(app.getHttpServer())
			.put(`/api/procedures/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/procedures/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/procedures/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/procedures/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/procedures/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
