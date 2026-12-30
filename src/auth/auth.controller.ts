import {
	Body,
	Controller,
	Get,
	Header,
	Post,
	Req,
	Res,
	UseGuards,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { AuthGuard } from '@nestjs/passport'
import { Recaptcha } from '@nestlab/google-recaptcha'
import type { Response } from 'express'
import { AuthDto, RegisterDto } from './auth.dto'
import { AuthService, lifetime, type OAuthUser } from './auth.service'
import { JwtAuthGuard } from './jwt/jwt.guard'
import { CurrentUser } from './decorators/current-user.decorator'

@Controller('auth')
export class AuthController {
	constructor(
		private readonly service: AuthService,
		private readonly config: ConfigService
	) {}

	@Post('login')
	@Header('Cache-Control', 'no-store')
	@Recaptcha()
	login(@Body() data: AuthDto) {
		return this.service.login(data)
	}

	@Post('register')
	@Header('Cache-Control', 'no-store')
	@Recaptcha()
	register(@Body() data: RegisterDto) {
		return this.service.register(data)
	}

	@Get('me')
	@Header('Cache-Control', 'no-store')
	@UseGuards(JwtAuthGuard)
	me(@CurrentUser('id') id: string, @CurrentUser('roles') roles: string[]) {
		return { id, roles }
	}

	@Post('logout')
	@UseGuards(JwtAuthGuard)
	async logout(
		@CurrentUser('sessionId') sessionId: string,
		@Res({ passthrough: true }) res: Response
	) {
		await this.service.logout(sessionId)
		res.clearCookie('token', {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: this.secure,
		})
	}

	private get secure() {
		return this.config.get('NODE_ENV') === 'production'
	}

	private async finish(user: OAuthUser, res: Response) {
		const { token } = await this.service.loginOAuth(user)
		res.cookie('token', token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: this.secure,
			maxAge: lifetime * 1000,
		})
		res.set('Cache-Control', 'no-store')
		res.redirect(this.config.getOrThrow<string>('CLIENT_OAUTH_REDIRECT_URL'))
	}

	@Get('github')
	@UseGuards(AuthGuard('github'))
	githubAuth() {}

	@Get('github/redirect')
	@UseGuards(AuthGuard('github'))
	githubAuthRedirect(@Req() req: { user: OAuthUser }, @Res() res: Response) {
		return this.finish(req.user, res)
	}

	@Get('google')
	@UseGuards(AuthGuard('google'))
	googleAuth() {}

	@Get('google/redirect')
	@UseGuards(AuthGuard('google'))
	googleAuthRedirect(@Req() req: { user: OAuthUser }, @Res() res: Response) {
		return this.finish(req.user, res)
	}

	@Get('yandex')
	@UseGuards(AuthGuard('yandex'))
	yandexAuth() {}

	@Get('yandex/redirect')
	@UseGuards(AuthGuard('yandex'))
	yandexAuthRedirect(@Req() req: { user: OAuthUser }, @Res() res: Response) {
		return this.finish(req.user, res)
	}
}
