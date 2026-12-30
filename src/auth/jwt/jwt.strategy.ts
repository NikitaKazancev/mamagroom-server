import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { PrismaService } from 'src/prisma.service'
import { publicUser } from '../user/user.repository'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
	constructor(
		config: ConfigService,
		private readonly db: PrismaService
	) {
		super({
			jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
			secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
			algorithms: ['HS256'],
		})
	}

	async validate({ sub, jti }: { sub?: string; jti?: string }) {
		if (typeof sub !== 'string' || typeof jti !== 'string') return null
		const session = await this.db.authSession.findUnique({
			where: { id: jti, userId: sub, expiresAt: { gt: new Date() } },
			select: { user: { select: publicUser } },
		})
		if (!session || session.user.isDeleted) return null
		return { ...session.user, sessionId: jti }
	}
}
