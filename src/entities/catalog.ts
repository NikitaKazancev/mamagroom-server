import {
	createParamDecorator,
	ExecutionContext,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { Prisma, Role } from '@prisma/client'
import { Request } from 'express'
import { JwtAuthGuard } from 'src/auth/jwt/jwt.guard'
import { PrismaService } from 'src/prisma.service'

@Injectable()
export class CatalogGuard extends JwtAuthGuard {
	canActivate(ctx: ExecutionContext) {
		if (!ctx.switchToHttp().getRequest<Request>().headers.authorization)
			return true
		return super.canActivate(ctx)
	}
}

export const CanViewDeleted = createParamDecorator(
	(roles: Role[], ctx: ExecutionContext) => {
		const user = ctx.switchToHttp().getRequest<Request>().user as
			{ roles: Role[] } | undefined
		return (
			!!user &&
			(user.roles.includes(Role.fullAccess) ||
				roles.some((role) => user.roles.includes(role)))
		)
	}
)

export function visibleFilter<T extends { isDeleted?: boolean }>(
	filter: T,
	editor: boolean
) {
	if (editor) return filter
	if (filter.isDeleted) throw new ForbiddenException()
	return { ...filter, isDeleted: false }
}

export function visibleRecord<T extends { isDeleted: boolean }>(
	row: T | null,
	editor: boolean
) {
	if (!row || (!editor && row.isDeleted)) throw new NotFoundException()
	return row
}

// Each replica takes the same transaction-scoped PostgreSQL lock before
// checking dimensions or allocating positions. Reads remain independent.
export function serialWrite<T>(
	db: PrismaService,
	group: 'prices' | 'menu' | 'slider' | 'values',
	write: (tx: Prisma.TransactionClient) => Promise<T>
) {
	return db.$transaction(
		async (tx) => {
			const key = 'mamagroom:' + group
			await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtext(${key})::bigint)`
			return write(tx)
		},
		{ isolationLevel: 'ReadCommitted' }
	)
}
