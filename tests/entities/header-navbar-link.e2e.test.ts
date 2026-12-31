import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { testApp } from '../app'
import request from 'supertest'
import { loginAdmin } from '../login-admin'

describe('HeaderNavbarLink (e2e)', () => {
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

	it('/header-navbar-links (GET)', async () => {
		const res = await request(app.getHttpServer())
			.get('/api/header-navbar-links')
			.expect(200)
		expect(Array.isArray(res.body)).toBe(true)
	})

	it('/header-navbar-links (POST) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.post('/api/header-navbar-links')
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/header-navbar-links (POST) с корректным токеном', async () => {
		const data = { name: 'TEST', link: '/TEST', language: 'ru' }

		const res = await request(app.getHttpServer())
			.post('/api/header-navbar-links')
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(201)
		id = res.body.id
		expect(res.body).toMatchObject(data)
	})

	it('/header-navbar-links/id (PUT) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.put(`/api/header-navbar-links/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.send({ name: 'TEST' })
			.expect(401)
	})

	it('/header-navbar-links/id (PUT) с корректным токеном', async () => {
		const data = { name: 'TEST 2', link: '/TEST_2', language: 'en' }

		const res = await request(app.getHttpServer())
			.put(`/api/header-navbar-links/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.send(data)
			.expect(200)
		expect(res.body).toMatchObject(data)
	})

	it('/header-navbar-links/:id (DELETE) с неверным токеном', async () => {
		await request(app.getHttpServer())
			.delete(`/api/header-navbar-links/${id}`)
			.set('Authorization', 'Bearer wrong_token')
			.expect(401)
	})

	it('/header-navbar-links/:id (DELETE) с корректным токеном', async () => {
		const res = await request(app.getHttpServer())
			.delete(`/api/header-navbar-links/${id}`)
			.set('Authorization', `Bearer ${token}`)
			.expect(200)
		expect(res.body.isDeleted).toBe(true)
	})
})
