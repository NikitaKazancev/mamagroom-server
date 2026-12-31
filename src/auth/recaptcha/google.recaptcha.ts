import { ConfigService } from '@nestjs/config'
import type { GoogleRecaptchaModuleOptions } from '@nestlab/google-recaptcha'
import { isDev } from 'src/utils/functions'

export const getGoogleRecaptchaConfig = async (
	configService: ConfigService
): Promise<GoogleRecaptchaModuleOptions> => ({
	type: 'v2',
	secretKey: isDev(configService) ? 'disabled' : configService.getOrThrow<string>('GOOGLE_RECAPTCHA_SECRET_KEY'),
	response: req => req.headers.recaptcha,
	skipIf: isDev(configService),
})
