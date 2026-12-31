import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('MainSlider (e2e)', () => {
	let app: INestApplication
	let token: string
	let id: string

	beforeAll(async () => {
		app = await testApp()

		token = await loginAdmin(app, '/api')
	})

	afterAll(async () => {
		await request(app.getHttpServer())
			.delete('/api/delete-marked-for-deletion')
			.set('Authorization', `Bearer ${token}`)
		await app.close()
	})

	it('/main-slider (GET)', async () => {
		const res = await request(app.getHttpServer())
			.get('/api/main-slider')
			.expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/main-slider (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/main-slider')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/main-slider (POST) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.post('/api/main-slider')
			.set('Authorization', `Bearer ${token}`)
			.send({})
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject({
			id,
		})
	})

	it('/main-slider/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/main-slider/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/main-slider/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/main-slider/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/main-slider/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/main-slider/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
