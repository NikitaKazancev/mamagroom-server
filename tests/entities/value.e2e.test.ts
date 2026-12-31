import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('Value (e2e)', () => {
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

	it('/values (GET)', async () => {
		const res = await request(app.getHttpServer()).get('/api/values').expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/values (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/values')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/values (POST) с корректным токеном', async () => {
		const data = {
			title: 'TEST',
			description: 'cool value',
			language: 'ru',
		}

		const res = await request(app.getHttpServer())
			.post('/api/values')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/values/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/values/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/values/id (PUT) с корректным токеном', async () => {
		const data = {
			title: 'TEST 2',
			description: 'great value',
			language: 'en',
		}

		const res = await request(app.getHttpServer())
			.put(`/api/values/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/values/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/values/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/values/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/values/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
