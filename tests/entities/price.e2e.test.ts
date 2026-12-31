import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('Price (e2e)', () => {
	let app: INestApplication
	let token: string
	let id: string
	let procedureId: string
	let breedId: string

	beforeAll(async () => {
		app = await testApp()

		token = await loginAdmin(app, '/api')
	})

	afterAll(async () => {
		for (const path of ['/procedures/' + procedureId, '/breeds/' + breedId]) {
			await request(app.getHttpServer())
				.delete('/api' + path)
				.set('Authorization', 'Bearer ' + token)
		}
		await request(app.getHttpServer())
			.delete('/api/delete-marked-for-deletion')
			.set('Authorization', `Bearer ${token}`)
		await app.close()
	})

	it('/prices (GET)', async () => {
		const res = await request(app.getHttpServer()).get('/api/prices').expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/prices (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/prices')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/prices (POST) с корректным токеном', async () => {
		const procedureRes = await request(app.getHttpServer())
			.post('/api/procedures')
			.set('Authorization', `Bearer ${token}`)
			.send({
				name: 'TEST',
				description: '',
				language: 'ru',
			})
			.expect(201)
		const breedRes = await request(app.getHttpServer())
			.post('/api/breeds')
			.set('Authorization', `Bearer ${token}`)
			.send({
				name: 'TEST',
				type: 'smallDog',
				language: 'ru',
			})
			.expect(201)

		procedureId = procedureRes.body.id
		breedId = breedRes.body.id

		const data = {
			breedId,
			procedureId,
			weight: 30,
			time: 60,
			price: 1000,
		}

		const res = await request(app.getHttpServer())
			.post('/api/prices')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/prices/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/prices/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/prices/id (PUT) с корректным токеном', async () => {
		const data = {
			breedId,
			procedureId,
			weight: null,
			time: 120,
			price: 2000,
		}

		const res = await request(app.getHttpServer())
			.put(`/api/prices/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/prices/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/prices/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/prices/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/prices/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
