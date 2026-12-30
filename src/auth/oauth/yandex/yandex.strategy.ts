import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy } from 'passport-yandex'
import { identity, type OAuthProfile, stateStore } from '../profile'

@Injectable()
export class YandexStrategy extends PassportStrategy(Strategy, 'yandex') {
	constructor(config: ConfigService) {
		const options = {
			clientID: config.getOrThrow<string>('YANDEX_OAUTH_CLIENT_ID'),
			clientSecret: config.getOrThrow<string>('YANDEX_OAUTH_CLIENT_SECRET'),
			callbackURL: config.getOrThrow<string>('YANDEX_OAUTH_CALLBACK_URL'),
			store: stateStore('yandex', config.get('NODE_ENV') === 'production'),
		}
		super(options)
	}

	validate(_access: string, _refresh: string, profile: OAuthProfile) {
		return identity('yandex', profile)
	}
}
