import { AsyncLocalStorage } from 'node:async_hooks'
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable } from 'rxjs'
import type { User } from '@prisma/client'

type Actor = { id: string; label: string }
const context = new AsyncLocalStorage<Actor>()

export function currentActor() {
	return context.getStore()
}

// Passport has verified the session before interceptors run. Snapshot only attribution.
@Injectable()
export class ActorInterceptor implements NestInterceptor {
	intercept(ctx: ExecutionContext, next: CallHandler) {
		const { user } = ctx.switchToHttp().getRequest<{ user?: User & { sessionId?: string } }>()
		if (!user?.sessionId) return next.handle()
		const actor = { id: user.id, label: user.name ? user.name + ' · ' + user.email : user.email }
		return new Observable(subscriber => context.run(actor, () => next.handle().subscribe(subscriber)))
	}
}
