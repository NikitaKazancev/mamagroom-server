import { JwtStrategy } from './jwt/jwt.strategy'
import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { UserModule } from 'src/auth/user/user.module'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { GithubStrategy } from './oauth/github/github.strategy'
import { GoogleStrategy } from './oauth/google/google.strategy'
import { YandexStrategy } from './oauth/yandex/yandex.strategy'

@Module({
	imports: [
		JwtModule.registerAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: async (configService: ConfigService) => ({
				secret: configService.getOrThrow<string>('JWT_SECRET'),
			}),
		}),
		UserModule,
	],
	controllers: [AuthController],
	providers: [
		AuthService,
		JwtStrategy,
		GithubStrategy,
		GoogleStrategy,
		YandexStrategy,
	],
	exports: [AuthService],
})
export class AuthModule {}
