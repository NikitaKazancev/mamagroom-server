import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('Breed (e2e)', () => {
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

	it('/breeds (GET)', async () => {
		const res = await request(app.getHttpServer()).get('/api/breeds').expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/breeds (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/breeds')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/breeds (POST) с корректным токеном', async () => {
		const data = { name: 'TEST', type: 'bigDog', language: 'ru' }

		const res = await request(app.getHttpServer())
			.post('/api/breeds')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/breeds/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/breeds/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/breeds/id (PUT) с корректным токеном', async () => {
		const data = { name: 'TEST 2', type: 'smallDog', language: 'en' }

		const res = await request(app.getHttpServer())
			.put(`/api/breeds/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/breeds/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/breeds/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/breeds/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/breeds/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
