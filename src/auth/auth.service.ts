import {
	ConflictException,
	Injectable,
	Logger,
	UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Prisma } from '@prisma/client'
import { hash, verify } from 'argon2'
import { randomBytes } from 'node:crypto'
import { PrismaService } from 'src/prisma.service'
import { AuthDto, RegisterDto } from './auth.dto'
import type { identity } from './oauth/profile'
import { publicUser } from './user/user.repository'
import { UserService } from './user/user.service'

export type OAuthUser = ReturnType<typeof identity>
type Account = Prisma.UserGetPayload<{ select: typeof publicUser }>
export const lifetime = 7 * 24 * 60 * 60

@Injectable()
export class AuthService {
	private readonly fallback = hash(randomBytes(32))

	constructor(
		private readonly users: UserService,
		private readonly db: PrismaService,
		private readonly jwt: JwtService
	) {}

	async login(data: AuthDto) {
		const account = await this.db.user.findUnique({
			where: { email: data.email },
			select: { ...publicUser, password: true },
		})
		const matches = await verify(
			account?.password ?? (await this.fallback),
			data.password
		)
		if (!matches || !account || account.isDeleted)
			throw new UnauthorizedException('Invalid credentials')
		return this.issue(account)
	}

	async register({ email, password }: RegisterDto) {
		return this.issue(await this.users.create({ email, password, roles: [] }))
	}

	async logout(sessionId: string) {
		await this.db.authSession.deleteMany({ where: { id: sessionId } })
	}

	async loginOAuth(profile: OAuthUser) {
		if (!profile?.oauthIdentity) throw new UnauthorizedException()
		// Never link an existing password account using only a matching email.
		try {
			const password = await hash(randomBytes(32))
			const user = await this.db.write(tx => tx.user.upsert({
				where: { oauthIdentity: profile.oauthIdentity },
				create: {
					...profile,
					password,
					roles: [],
				},
				update: {},
				select: publicUser,
			}))
			if (user.isDeleted) throw new UnauthorizedException()
			return this.issue(user)
		} catch (error) {
			if (
				error instanceof Prisma.PrismaClientKnownRequestError &&
				error.code === 'P2002'
			) {
				throw new ConflictException('Sign in with the original login method')
			}
			throw error
		}
	}

	private cleanup?: NodeJS.Timeout

	onModuleInit() {
		this.cleanup = setInterval(() => {
			void this.sweep().catch(() => Logger.warn('Session cleanup unavailable', 'AuthService'))
		}, 15 * 60_000).unref()
	}

	onModuleDestroy() {
		clearInterval(this.cleanup)
	}

	async sweep() {
		const expired = await this.db.authSession.findMany({
			where: { expiresAt: { lte: new Date() } },
			orderBy: { expiresAt: 'asc' }, take: 500, select: { id: true },
		})
		if (expired.length) await this.db.authSession.deleteMany({
			where: { id: { in: expired.map(row => row.id) }, expiresAt: { lte: new Date() } },
		})
	}

	private async issue(user: Account) {
		const expiresAt = new Date(Date.now() + lifetime * 1000)
		const session = await this.db.$transaction(async tx => {
			// Serialize issuance with UserRepository.change without holding a lock during Argon2.
			// A real row update also invalidates a concurrent Serializable revocation snapshot.
			const claimed = await tx.user.updateMany({
				where: { id: user.id, updatedAt: user.updatedAt, isDeleted: false },
				data: { updatedAt: user.updatedAt },
			})
			if (!claimed.count) throw new UnauthorizedException()
			return tx.authSession.create({ data: { userId: user.id, expiresAt } })
		})
		const token = this.jwt.sign(
			{ sub: user.id, jti: session.id },
			{ expiresIn: lifetime, algorithm: 'HS256' }
		)
		const { id, email, roles, name, createdAt, updatedAt, isDeleted } = user
		return { id, email, roles, name, createdAt, updatedAt, isDeleted, token }
	}
}
