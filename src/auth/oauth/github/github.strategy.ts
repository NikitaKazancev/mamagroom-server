import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy } from 'passport-github2'
import { identity, type OAuthProfile, stateStore } from '../profile'

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
	constructor(config: ConfigService) {
		const options = {
			clientID: config.getOrThrow<string>('GITHUB_OAUTH_CLIENT_ID'),
			clientSecret: config.getOrThrow<string>('GITHUB_OAUTH_CLIENT_SECRET'),
			callbackURL: config.getOrThrow<string>('GITHUB_OAUTH_CALLBACK_URL'),
			store: stateStore('github', config.get('NODE_ENV') === 'production'),
			scope: ['user:email'],
			allRawEmails: true,
		}
		super(options)
	}

	validate(_access: string, _refresh: string, profile: OAuthProfile) {
		return identity('github', profile)
	}
}
