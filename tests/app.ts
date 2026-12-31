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
