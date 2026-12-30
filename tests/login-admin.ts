import type { INestApplication } from '@nestjs/common'
import { Role } from '@prisma/client'
import { hash } from 'argon2'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { PrismaService } from '../src/prisma.service'

export async function loginAdmin(
	app: INestApplication,
	prefix = ''
): Promise<string> {
	const email = 'admin@example.test'
	const password = randomUUID()
	const account = { password: await hash(password), roles: [Role.fullAccess] }
	await app.get(PrismaService).user.upsert({
		where: { email },
		create: { email, ...account },
		update: account,
	})
	const response = await request(app.getHttpServer())
		.post(prefix + '/auth/login')
		.send({ email, password })
		.expect(201)
	return response.body.token
}
