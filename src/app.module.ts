import { PurgeService } from './purge.service'
import { APP_INTERCEPTOR } from '@nestjs/core'
import { ActorInterceptor } from './history/actor'
import { HistoryController } from './history/history.controller'
import { HistoryService } from './history/history.service'
import { validateEnvironment } from './config'
import { PrismaModule } from './prisma.module'
import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { ServeStaticModule } from '@nestjs/serve-static'
import { GoogleRecaptchaModule } from '@nestlab/google-recaptcha'
import { STATIC_ROOT } from './file/utils/file.constants'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { getGoogleRecaptchaConfig } from './auth/recaptcha/google.recaptcha'
import { UserModule } from './auth/user/user.module'
import { BreedModule } from './entities/breed/breed.module'
import { ConstantModule } from './entities/constant/constant.module'
import { PriceModule } from './entities/price/price.module'
import { ProcedureModule } from './entities/procedure/procedure.module'
import { FileModule } from './file/file.module'

@Module({
	imports: [
		PrismaModule,
		ServeStaticModule.forRoot({
			rootPath: STATIC_ROOT,
			serveRoot: '/api/static',
		}),
		ConfigModule.forRoot({
			isGlobal: true,
			validate: validateEnvironment,
		}),
		GoogleRecaptchaModule.forRootAsync({
			global: true,
			imports: [ConfigModule],
			useFactory: getGoogleRecaptchaConfig,
			inject: [ConfigService],
		}),
		BreedModule,
		ConstantModule,
		PriceModule,
		ProcedureModule,
		FileModule,
		AuthModule,
		UserModule,
	],
	providers: [PurgeService, HistoryService, { provide: APP_INTERCEPTOR, useClass: ActorInterceptor }],
	controllers: [AppController, HistoryController],
})
export class AppModule {}
