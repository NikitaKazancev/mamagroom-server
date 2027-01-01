import type { Breed, Procedure, Price } from '@prisma/client'
import type { Language } from 'src/utils/constants'

// GET projects the requested language. The default RU projection also
// includes English fields so editors receive one consistent version.
export function localBreed(row: Breed, language?: Language) {
	const { nameEn, workTitleEn, workTextEn, ...base } = row
	return language === 'en'
		? { ...base, language, name: nameEn, workTitle: workTitleEn, workText: workTextEn }
		: { ...(language ? base : row), language: 'ru' as const }
}

type Service = Pick<Procedure, 'id' | 'name' | 'nameEn' | 'description' | 'descriptionEn' | 'isDeleted'>

export function localProcedure<T extends Service>(row: T, language?: Language) {
	const { nameEn, descriptionEn, ...base } = row
	return language === 'en'
		? { ...base, language, name: nameEn, description: descriptionEn }
		: { ...(language ? base : row), language: 'ru' as const }
}

export function localPrice(row: Price & { procedure: Service }, language?: Language) {
	const { descriptionEn, procedure, ...base } = row
	return {
		...(language === 'en' ? { ...base, description: descriptionEn } : language ? base : row),
		procedure: localProcedure(procedure, language),
	}
}

// Support existing public links and queries to the imported catalog.
export function catalogId(id: string) {
	return id.replace(/^(demo|mg|dikidi)-en-/, '$1-ru-')
}
