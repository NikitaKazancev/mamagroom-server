require('dotenv/config')

const url = new URL(process.env.DATABASE_TEST_URL || 'file:///')
if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
	!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
	!/^\/[a-z0-9_]+_test$/.test(url.pathname) || url.search) {
	throw new Error('Set DATABASE_TEST_URL to a local PostgreSQL database ending in _test without query parameters')
}
process.env.DATABASE_MAIN_URL = process.env.DATABASE_READ_URL = url.href
