import { UnauthorizedException } from '@nestjs/common'
import { isEmail } from 'class-validator'
import { randomBytes } from 'node:crypto'
import type { StateStore } from 'passport-oauth2'
import type { Request } from 'express'

export type Provider = 'github' | 'google' | 'yandex'
export type OAuthProfile = {
	id: string
	displayName?: string
	username?: string
	emails?: { value: string; verified?: boolean; primary?: boolean }[]
}

export function identity(provider: Provider, profile: OAuthProfile) {
	const address = profile.emails?.find(
		(item) =>
			provider === 'yandex' ||
			(item.verified === true && (provider !== 'github' || item.primary))
	)
	if (!profile.id || !address || !isEmail(address.value))
		throw new UnauthorizedException()
	return {
		oauthIdentity: provider + ':' + profile.id,
		email: address.value.trim().toLowerCase(),
		name: profile.displayName || profile.username,
	}
}

// Passport's callback must match the browser and the provider that started login.
export function stateStore(provider: Provider, secure: boolean): StateStore {
	const cookie = 'oauth-' + provider
	const options = {
		path: '/api/auth/' + provider,
		httpOnly: true,
		secure,
		sameSite: 'lax' as const,
	}
	return {
		store(
			req: Request,
			meta: unknown,
			callback?: (err: null, state: string) => void
		) {
			const done = typeof meta === 'function' ? meta : callback
			if (!done || !req.res) throw new UnauthorizedException()
			const state = randomBytes(32).toString('base64url')
			req.res.cookie(cookie, state, { ...options, maxAge: 600000 })
			done(null, state)
		},
		verify(
			req: Request,
			state: string,
			meta: unknown,
			callback?: (err: null, valid: boolean, info: unknown) => void
		) {
			const done = typeof meta === 'function' ? meta : callback
			if (!done || !req.res) throw new UnauthorizedException()
			req.res.clearCookie(cookie, options)
			done(
				null,
				typeof state === 'string' &&
					state.length > 0 &&
					state === req.cookies?.[cookie],
				undefined
			)
		},
	}
}
