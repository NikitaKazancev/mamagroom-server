import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy } from 'passport-google-oauth20'
import { identity, type OAuthProfile, stateStore } from '../profile'

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
	constructor(config: ConfigService) {
		const options = {
			clientID: config.getOrThrow<string>('GOOGLE_OAUTH_CLIENT_ID'),
			clientSecret: config.getOrThrow<string>('GOOGLE_OAUTH_CLIENT_SECRET'),
			callbackURL: config.getOrThrow<string>('GOOGLE_OAUTH_CALLBACK_URL'),
			store: stateStore('google', config.get('NODE_ENV') === 'production'),
			scope: ['email', 'profile'],
		}
		super(options)
	}

	validate(_access: string, _refresh: string, profile: OAuthProfile) {
		return identity('google', profile)
	}
}
