import { ValidationPipe } from '@nestjs/common'
import type { INestApplication } from '@nestjs/common'
import cookieParser from 'cookie-parser'
import { MyExceptionFilter } from './filters/exception.filter'

export function configureApp(app: INestApplication) {
	app.setGlobalPrefix('api')
	app.use(cookieParser())
	app.enableCors({
		origin: process.env.CORS_ORIGINS?.split(',').map(origin => origin.trim()) ?? ['http://localhost', 'https://mamagroom.ru'],
		credentials: true,
	})
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
		})
	)
	app.useGlobalFilters(new MyExceptionFilter())
}
