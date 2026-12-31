import type { INestApplication } from '@nestjs/common'
import request from 'supertest'
import { Test, type TestingModuleBuilder } from '@nestjs/testing'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/configure-app'

export async function testApp(customize?: (builder: TestingModuleBuilder) => void) {
	const builder = Test.createTestingModule({ imports: [AppModule] })
	customize?.(builder)
	const app = (await builder.compile()).createNestApplication()
	configureApp(app)
	await app.init()
	return app
}

export async function purge(app: INestApplication, auth: string) {
	const api = request(app.getHttpServer())
	const path = '/api/delete-marked-for-deletion'
	const { body } = await api.get(path).set('Authorization', auth).expect(200)
	return api.delete(path).set('Authorization', auth).set('x-purge-revision', body.revision).expect(200)
}
