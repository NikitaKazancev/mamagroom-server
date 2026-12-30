import { ConfigService } from '@nestjs/config'

export const prefix = (className: string, lang: string = '') => {
	if (lang) {
		return `(${lang}) [${className}]:`
	}

	return `[${className}]:`
}

export const isDev = (configService: ConfigService) =>
	configService.get('NODE_ENV') === 'development' ||
	configService.get('NODE_ENV') === 'test'
