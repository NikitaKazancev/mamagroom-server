import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('User (e2e)', () => {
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

	it('/users (GET) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.get('/api/users')
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/users (GET) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.get('/api/users')
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/users (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/users')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/users (POST) с корректным токеном', async () => {
		const data = {
			email: 'test@test.ru',
			password: 'Example-Test-123',
			roles: ['userGet'],
		}

		const res = await request(app.getHttpServer())
			.post('/api/users')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject({
			email: data.email,
			roles: data.roles,
		})
		expect(res.body).not.toHaveProperty('password')
	})

	it('/users/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/users/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/users/id (PUT) с корректным токеном', async () => {
		const data = {
			email: 'test2@test.ru',
			password: 'Example-Test-234',
			roles: ['userPost'],
		}

		const res = await request(app.getHttpServer())
			.put(`/api/users/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject({
			email: data.email,
			roles: data.roles,
		})
		expect(res.body).not.toHaveProperty('password')
	})

	it('/users/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/users/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/users/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/users/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
