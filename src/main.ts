import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'

async function bootstrap() {
	const app = await NestFactory.create(AppModule)
	app.enableShutdownHooks()
	configureApp(app)
	await app.listen(Number(process.env.PORT ?? 8080), process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
}
void bootstrap()
