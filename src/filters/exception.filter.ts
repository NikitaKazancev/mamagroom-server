import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { NotFoundException, ConflictException } from '@nestjs/common'
import {
	ArgumentsHost,
	Catch,
	ExceptionFilter,
	HttpException,
	HttpStatus,
	Logger,
} from '@nestjs/common'

@Catch()
export class MyExceptionFilter implements ExceptionFilter {
	private readonly logger = new Logger(MyExceptionFilter.name)

	catch(exception: unknown, host: ArgumentsHost) {
		const ctx = host.switchToHttp()
		const response = ctx.getResponse()
		const request = ctx.getRequest()

		if (exception instanceof Prisma.PrismaClientKnownRequestError) {
			if (exception.code === 'P2025') exception = new NotFoundException()
			else if (exception.code === 'P2034') exception = new ConflictException('STALE_RECORD')
			else if (['P2002', 'P2003'].includes(exception.code))
				exception = new ConflictException()
		}
		const status =
			exception instanceof HttpException
				? exception.getStatus()
				: HttpStatus.INTERNAL_SERVER_ERROR

		const payload =
			exception instanceof HttpException
				? exception.getResponse()
				: 'Internal server error'

		const message = typeof payload === 'string' ? payload : 'message' in payload ? payload.message : 'Request failed'
		const requestId = randomUUID()
		response.set('X-Request-Id', requestId)
		const reason = exception instanceof Error ? exception.name : 'Unknown'
		const logMessage = `[${requestId}] ${reason} Error ${status} at ${request.method} ${request.path}`

		if (status < 500) {
			this.logger.warn(logMessage)
		} else {
			this.logger.error(logMessage)
		}

		if (request.method === 'GET' && /^\/api\/auth\/(github|google|yandex)\/redirect$/.test(request.path)
			&& request.headers.accept?.includes('text/html')) {
			response.set('Cache-Control', 'no-store')
			return response.redirect(303, '/auth/redirect?failure=' + (status === 409 ? 'conflict' : 'provider'))
		}

		response.status(status).json({
			requestId,
			code: typeof message === 'string' && ['HIDDEN_DUPLICATE','DUPLICATE','STALE_RECORD'].includes(message)
				? message : status === 409 ? 'CONFLICT' : status === 404 ? 'NOT_FOUND' : 'HTTP_' + status,
			statusCode: status,
			timestamp: new Date().toISOString(),
			path: request.path,
			message,
		})
	}
}
