import { PurgeService } from './purge.service'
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
import { HeaderNavbarLinkModule } from './entities/header-navbar-link/header-navbar-link.module'
import { MainSliderModule } from './entities/main-slider/main-slider.module'
import { MasterModule } from './entities/master/master.module'
import { PriceModule } from './entities/price/price.module'
import { ProcedureModule } from './entities/procedure/procedure.module'
import { ReviewModule } from './entities/review/review.module'
import { VacancyModule } from './entities/vacancy/vacancy.module'
import { ValueModule } from './entities/value/value.module'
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
		HeaderNavbarLinkModule,
		MainSliderModule,
		MasterModule,
		PriceModule,
		ProcedureModule,
		VacancyModule,
		ValueModule,
		ReviewModule,
		FileModule,
		AuthModule,
		UserModule,
	],
	providers: [PurgeService],
	controllers: [AppController],
})
export class AppModule {}
