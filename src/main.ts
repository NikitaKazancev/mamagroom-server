import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import cookieParser from 'cookie-parser'
import { AppModule } from './app.module'
import { MyExceptionFilter } from './filters/exception.filter'

async function bootstrap() {
	const app = await NestFactory.create(AppModule)

	app.enableShutdownHooks()
	app.setGlobalPrefix('api')
	app.use(cookieParser())
	app.enableCors({
		origin: ['http://localhost', 'https://mamagroom.ru'],
		credentials: true,
		exposedHeaders: ['set-cookie'],
	})
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
		})
	)
	app.useGlobalFilters(new MyExceptionFilter())

	await app.listen(8080)
}
bootstrap()
