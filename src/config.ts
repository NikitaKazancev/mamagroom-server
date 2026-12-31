export function validateEnvironment(env: Record<string, unknown>) {
	const keys = ['DATABASE_MAIN_URL','JWT_SECRET','CLIENT_OAUTH_REDIRECT_URL',
		...['GITHUB','GOOGLE','YANDEX'].flatMap(provider =>
			['CLIENT_ID','CLIENT_SECRET','CALLBACK_URL'].map(key => provider + '_OAUTH_' + key))]
	if (env.NODE_ENV === 'production') keys.push('GOOGLE_RECAPTCHA_SECRET_KEY')
	for (const key of keys) {
		const value = env[key]
		if (typeof value !== 'string' || !value.trim()) throw new Error('Missing setting ' + key)
		if (key.endsWith('_URL') && key !== 'DATABASE_MAIN_URL') {
			if (!URL.canParse(value) || !['https:', ...(env.NODE_ENV === 'production' ? [] : ['http:'])].includes(new URL(value).protocol))
				throw new Error('Invalid setting ' + key)
		}
	}
	const port = Number(env.PORT ?? 8080)
	if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
	return env
}
