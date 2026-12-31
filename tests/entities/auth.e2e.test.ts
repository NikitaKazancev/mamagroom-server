import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { verify } from 'argon2'
import request from 'supertest'
import { loginAdmin } from '../login-admin'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { PrismaService } from '../../src/prisma.service'
import { AuthService } from '../../src/auth/auth.service'
import { identity } from '../../src/auth/oauth/profile'

describe('API sessions', () => {
	let app: INestApplication
	let db: PrismaService
	let admin: string
	const account = {
		email: 'session@example.test',
		password: 'Local-Test-12345',
	}
	const api = () => request(app.getHttpServer())
	const me = (token: string) =>
		api().get('/api/auth/me').auth(token, { type: 'bearer' })
	async function login() {
		return (await api().post('/api/auth/login').send(account).expect(201)).body
			.token
	}

	beforeAll(async () => {
		const module = await Test.createTestingModule({
			imports: [AppModule],
		}).compile()
		app = module.createNestApplication()
		configureApp(app)
		await app.init()
		db = app.get(PrismaService)
		admin = await loginAdmin(app, '/api')
	})
	afterAll(async () => {
		await db.user.deleteMany({
			where: { email: { in: [account.email, 'oauth@example.test'] } },
		})
		await app.close()
	})

	it('uses the production prefix, CORS and safe error paths', async () => {
		const result = await api()
			.get('/api/users?code=private')
			.set('Origin', 'http://localhost')
			.expect(401)
		expect(result.headers['access-control-allow-origin']).toBe(
			'http://localhost'
		)
		expect(result.body.requestId).toBe(result.headers['x-request-id'])
		expect(result.body.path).toBe('/api/users')
		await api().get('/auth/me').expect(404)
		await api().delete('/api/delete-marked-for-deletion').expect(401)
	})

	it('rejects invalid registration data', async () => {
		for (const change of [
			{ email: 'bad' },
			{ password: '' },
			{ password: 'short' },
			{ password: 'a'.repeat(257) },
		]) {
			await api()
				.post('/api/auth/register')
				.send({ ...account, ...change })
				.expect(400)
		}
	})
	it('registers only unprivileged users and stores the hash privately', async () => {
		const result = await api()
			.post('/api/auth/register')
			.send({ ...account, roles: ['fullAccess'], isDeleted: true })
			.expect(201)
		expect(result.body).toMatchObject({
			email: account.email,
			roles: [],
			isDeleted: false,
		})
		expect(result.body).not.toHaveProperty('password')
		expect(result.headers['cache-control']).toBe('no-store')
		const row = await db.user.findUniqueOrThrow({
			where: { email: account.email },
		})
		expect(await verify(row.password, account.password)).toBe(true)
		await api().post('/api/auth/register').send(account).expect(409)
		await api()
			.get('/api/users')
			.set('Authorization', 'Bearer ' + result.body.token)
			.expect(403)
	})
	it('returns equivalent errors for wrong credentials', async () => {
		for (const email of [account.email, 'missing@example.test']) {
			const res = await api()
				.post('/api/auth/login')
				.send({ email, password: 'wrong' })
				.expect(401)
			expect(res.body.message).toBe('Invalid credentials')
		}
	})
	it('revokes only the logged-out session', async () => {
		const first = await login()
		const second = await login()
		await me(first).expect(200)
		await api()
			.post('/api/auth/logout')
			.set('Authorization', 'Bearer ' + first)
			.expect(201)
		await me(first).expect(401)
		await me(second).expect(200)
		await me('invalid').expect(401)
	})
	it('does not disclose credentials or accept unknown roles', async () => {
		const users = await api()
			.get('/api/users')
			.set('Authorization', 'Bearer ' + admin)
			.expect(200)
		for (const user of users.body) expect(user).not.toHaveProperty('password')
		await api()
			.post('/api/users')
			.set('Authorization', 'Bearer ' + admin)
			.send({ ...account, roles: ['unknown'] })
			.expect(400)
	})
	it('does not expose JWT in the OAuth redirect and verifies state', async () => {
		for (const provider of ['google', 'github', 'yandex']) {
			const res = await api()
				.get('/api/auth/' + provider)
				.expect(302)
			await api().get('/api/auth/' + provider + '/redirect?code=sample&state=bad')
				.set('Accept', 'text/html').expect(303).expect('Location', '/auth/redirect?failure=provider')
			expect(
				new URL(res.headers.location).searchParams.get('state')
			).toBeTruthy()
			expect(res.headers['set-cookie'][0]).toContain('HttpOnly')
			await api()
				.get('/api/auth/' + provider + '/redirect?code=sample&state=bad')
				.expect(401)
		}
	})
	it('binds provider identities without implicit email linking', async () => {
		const auth = app.get(AuthService)
		expect(() =>
			identity('google', { id: 'demo', emails: [{ value: account.email }] })
		).toThrow()
		const profile = identity('google', {
			id: 'demo',
			emails: [{ value: 'oauth@example.test', verified: true }],
		})
		const user = await auth.loginOAuth(profile)
		expect(user).not.toHaveProperty('password')
		expect((await auth.loginOAuth(profile)).id).toBe(user.id)
		await expect(
			auth.loginOAuth({
				...profile,
				oauthIdentity: 'github:demo',
				email: account.email,
			})
		).rejects.toMatchObject({ status: 409 })
	})
	it('rejects issuance from an obsolete account snapshot', async () => {
		const old = await db.user.findUniqueOrThrow({ where: { email: account.email } })
		await db.user.update({ where: { id: old.id }, data: { updatedAt: new Date(old.updatedAt.getTime() + 1) } })
		await expect(app.get(AuthService)['issue'](old)).rejects.toMatchObject({ status: 401 })
	})

	it('sweeps only expired sessions in bounded batches', async () => {
		const token = await login()
		const userId = (await me(token)).body.id
		const expired = await db.authSession.create({ data: { userId, expiresAt: new Date(0) } })
		await app.get(AuthService).sweep()
		expect(await db.authSession.findUnique({ where: { id: expired.id } })).toBeNull()
		await me(token).expect(200)
	})
	it('invalidates sessions on account changes and blocks deleted accounts', async () => {
		const first = await login()
		const { body } = await me(first).expect(200)
		const route = '/api/users/' + body.id
		await api()
			.put(route)
			.set('Authorization', 'Bearer ' + admin)
			.send({ ...account, roles: ['userPut'] })
			.expect(200)
		await me(first).expect(401)
		const second = await login()
		await api()
			.put(route)
			.set('Authorization', 'Bearer ' + second)
			.send({ ...account, roles: ['fullAccess'] })
			.expect(403)
		await api()
			.delete(route)
			.set('Authorization', 'Bearer ' + admin)
			.expect(200)
		await me(second).expect(401)
		await api().post('/api/auth/login').send(account).expect(401)
	})
})
