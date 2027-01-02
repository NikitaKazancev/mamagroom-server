import { ValidationPipe } from '@nestjs/common'
import type { INestApplication } from '@nestjs/common'
import type { RequestHandler } from 'express'
import cookieParser from 'cookie-parser'
import { MyExceptionFilter } from './filters/exception.filter'

export function configureApp(app: INestApplication) {
	app.setGlobalPrefix('api')
	const protectSession: RequestHandler = (req, res, next) => {
		if (req.headers.authorization || req.path.startsWith('/api/auth/'))
			res.set('Cache-Control', 'no-store')
		next()
	}
	app.use(protectSession)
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
