// Explicit demo data only. Never run from a migration or application startup.
require('dotenv/config')
const { randomBytes } = require('node:crypto')
const { PrismaClient } = require('@prisma/client')
const { PrismaPg } = require('@prisma/adapter-pg')

function connect() {
	const connectionString = process.env.DATABASE_MAIN_URL
	const { hostname } = new URL(connectionString)
	if (['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
		return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
	}
	if (!process.argv.includes('--production-demo') || !process.env.PG_TLS_CA_FILE) {
		throw Error('Remote demo requires --production-demo and PostgreSQL TLS')
	}
	const { PrismaService } = require('../dist/src/prisma.service')
	return new PrismaService()
}

async function seed(db) {
	// Never attach demo prices to a real catalog.
	for (const language of ['ru', 'en']) {
		const ru = language === 'ru'
		const breeds = ru ? ['Шпиц','Корги','Лабрадор','Мейн-кун'] : ['Pomeranian','Corgi','Labrador','Maine Coon']
		const services = ru ? ['Вычёсывание (демо)', 'Стрижка когтей (демо)'] : ['Brushing (demo)', 'Nail trim (demo)']
		for (const [model, names, ids] of [
			['breed', breeds, ['smallDog','mediumDog','bigDog','cat']],
			['procedure', services, ['service-0','service-1']]
		]) {
			for (const [index, name] of names.entries()) {
				const id = 'demo-' + language + '-' + ids[index]
				const rows = await db[model].findMany({ where: { OR: [{ id }, { language, name }] } })
				if (rows.some(row => row.id !== id || row.language !== language || row.name !== name || row.isDeleted)) {
					throw Object.assign(new Error(), {code:'Catalog conflict before demo insert: ' + id})
				}
			}
		}
	}
	const data = {}
	const add = (model, row) => (data[model] ??= []).push(row)
	add('user', { id: 'demo-user', email: 'demo@example.invalid', name: 'Demo', roles: [],
		password: await require('argon2').hash(randomBytes(32)) })
	for (const language of ['ru', 'en']) {
		const ru = language === 'ru'
		const id = 'demo-' + language + '-'
		const services = ru ? ['Вычёсывание (демо)', 'Стрижка когтей (демо)'] : ['Brushing (demo)', 'Nail trim (demo)']
		for (const [i, name] of services.entries()) add('procedure', { id: id + 'service-' + i, language, name })
		for (const [i, [type, name]] of [
			['smallDog', ru ? 'Шпиц' : 'Pomeranian'], ['mediumDog', ru ? 'Корги' : 'Corgi'],
			['bigDog', ru ? 'Лабрадор' : 'Labrador'], ['cat', ru ? 'Мейн-кун' : 'Maine Coon']
		].entries()) {
			const breedId = id + type
			add('breed', { id: breedId, language, name, type })
			for (const j of services.keys()) add('price', { id: breedId + '-' + j, breedId,
				procedureId: id + 'service-' + j, price: j ? 450 : 1200 + i * 200, time: j ? 15 : 45 + i * 5 })
		}
	}
	const summary = []
	await db.$transaction(async tx => {
		for (const [model, rows] of Object.entries(data)) {
			const { count } = await tx[model].createMany({ data: rows, skipDuplicates: true })
			summary.push({model, inserted: count, total: await tx[model].count()})
		}
	})
	console.table(summary)
}

const db = connect()
seed(db).catch(error => {
	console.error('Demo seed failed', error.code || error.name)
	process.exitCode = 1
}).finally(() => db.$disconnect())
