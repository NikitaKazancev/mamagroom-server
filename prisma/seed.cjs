// Explicit demo data only. Never run from a migration or application startup.
require('dotenv/config')
const fs = require('node:fs')
const path = require('node:path')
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

function image(folder, animal, base = 'seed-' + animal) {
	const dir = path.join(__dirname, '../static', folder)
	fs.mkdirSync(dir, { recursive: true })
	const filename = base + '.webp'
	const dest = path.join(dir, filename)
	if (!fs.existsSync(dest)) {
		fs.copyFileSync(path.join(__dirname, 'fixtures', animal + '.webp'), dest, fs.constants.COPYFILE_EXCL)
	}
	return filename
}

function constants(language) {
	const ru = language === 'ru'
	const rows = []
	function add(type, name, value) { rows.push({ language, type, name, value }) }
	for (const [page, title, description] of [
		['home', ru ? 'МамагруМ · демосайт' : 'MamagrooM · demo', ru ? 'Тестовые данные. Цены и услуги приведены для примера.' : 'Sample services and prices for testing only.'],
		['dogs', ru ? 'Груминг собак' : 'Dog grooming', ru ? 'Выберите породу, чтобы увидеть тестовые цены.' : 'Choose a breed to see sample prices.'],
		['cats', ru ? 'Груминг кошек' : 'Cat grooming', ru ? 'Выберите породу для просмотра демопрайса.' : 'Choose a breed to see sample prices.'],
		['masters', ru ? 'Наши мастера' : 'Our groomers', ru ? 'Демонстрационные профили' : 'Sample profiles'],
		['vacancies', ru ? 'Вакансии' : 'Careers', ru ? 'Примеры вакансий. Набор не ведётся.' : 'Sample positions only.']
	]) {
		add(page + '-page', 'main-title', title)
		add(page + '-page', 'main-description', description)
		if (['masters', 'dogs', 'cats'].includes(page)) {
			add(page + '-page', 'about-us-title', title)
			add(page + '-page', 'about-us-description', description)
			add(page + '-page', 'values-title', page === 'masters' ? title : (ru ? 'Породы' : 'Breeds'))
		}
	}
	for (const [name, value] of Object.entries({
		'about-us-title': ru ? 'О салоне' : 'About the salon',
		'about-us-description': ru ? 'Здесь можно познакомиться с услугами для собак и кошек.' : 'Explore services for dogs and cats.',
		'procedures-for-dogs-title': ru ? 'Для собак' : 'For dogs',
		'procedures-for-dogs-description': ru ? 'Мытьё, сушка и стрижка' : 'Baths, drying and haircuts',
		'procedures-for-cats-title': ru ? 'Для кошек' : 'For cats',
		'procedures-for-cats-description': ru ? 'Бережное вычёсывание' : 'Gentle brushing',
		'values-title': ru ? 'Наш подход' : 'Our approach'
	})) add('home-page', name, value)
	add('reviews', 'title', ru ? 'Пример отзыва и рейтинга' : 'Sample review and rating')
	for (const prefix of ['', 'personal-', 'clean-']) {
		// Only the overall score uses stars. The client formats ratios as percentages.
		add('reviews', prefix + 'rating', prefix ? '0.8' : '4')
		add('reviews', prefix + 'amount', '1')
	}
	return rows
}

// PostgreSQL cannot use deferred position constraints with ON CONFLICT
// DO NOTHING. Never overwrite an existing demo row or an occupied slot.
async function insertOrdered(tx, model, rows) {
	let count = 0
	for (const row of rows) {
		const { id, language, order, name, title } = row
		const keys = [{ id }]
		if (model === 'mainSlider') keys.push({ order })
		if (model === 'value') keys.push({ language, title }, { language, order })
		if (model === 'headerNavbarLink') keys.push({ language, name }, { language, order, parentLinkId: null })
		if (await tx[model].findFirst({ where: { OR: keys }, select: { id: true } })) continue
		await tx[model].create({ data: row })
		count++
	}
	return { count }
}

async function seed(db) {
	// Check before creating any files. Never attach demo prices to a real catalog.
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
	for (const page of ['home', 'dogs', 'cats', 'masters', 'vacancies']) {
		const folder = 'pages/' + page
		const dir = path.join(__dirname, '../static', folder)
		if (!fs.existsSync(dir) || !fs.readdirSync(dir).some(f => f.startsWith('main-bg'))) {
			image(folder, page === 'cats' ? 'cats' : 'dogs', 'main-bg-seed')
		}
	}
	for (const [order, animal] of ['dogs', 'cats'].entries()) {
		add('mainSlider', { id: 'demo-slide-' + animal, order, imageName: image('main-slider', animal) })
	}
	add('review', { id: 'demo-review', name: 'Демо / Demo', rating: 4, date: new Date('2026-12-01T12:00Z'),
		description: 'Тестовый отзыв для проверки отображения. Sample review.' })
	add('user', { id: 'demo-user', email: 'demo@example.invalid', name: 'Demo', roles: [],
		password: await require('argon2').hash(randomBytes(32)) })
	for (const language of ['ru', 'en']) {
		const ru = language === 'ru'
		const id = 'demo-' + language + '-'
		for (const row of constants(language)) add('constant', row)
		for (const [order, [slug, name]] of [
			['dogs', ru ? 'Собаки' : 'Dogs'], ['cats', ru ? 'Кошки' : 'Cats'],
			['masters', ru ? 'Мастера' : 'Groomers'], ['vacancies', ru ? 'Вакансии' : 'Careers']
		].entries()) add('headerNavbarLink', { id: id + slug, language, name, link: '/' + slug, order })
		add('master', { id: id + 'master', language, name: ru ? 'Анна (демо)' : 'Anna (demo)', position: ru ? 'Грумер' : 'Groomer',
			description: ru ? 'Уход за шерстью собак и кошек' : 'Dog and cat coat care' })
		add('vacancy', { id: id + 'job', language, name: ru ? 'Ассистент (пример)' : 'Assistant (sample)',
			description: ru ? 'Подготовка рабочего места' : 'Preparing the grooming station' })
		add('value', { id: id + 'value', language, order: 1, title: ru ? 'Бережный уход' : 'Gentle care',
			description: ru ? 'Даём питомцу время освоиться.' : 'Pets have time to settle in.', imageName: image('values', 'cats', id + 'care') })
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
			const { count } = ['headerNavbarLink', 'mainSlider', 'value'].includes(model)
				? await insertOrdered(tx, model, rows)
				: await tx[model].createMany({ data: rows, skipDuplicates: true })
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
