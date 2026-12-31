const page = ['main-title', 'main-description']
const section = [...page, 'about-us-title', 'about-us-description', 'values-title']

export const constantNames: Record<string, readonly string[]> = {
	studio: [
		'title',
		'accent',
		'intro',
		'visit-title',
		'visit',
		'address',
		'hours',
		'question-one',
		'answer-one',
		'question-two',
		'answer-two',
		'question-three',
		'answer-three',
		'question-four',
		'answer-four',
	],
	'home-page': [
		...section,
		'procedures-for-dogs-title',
		'procedures-for-dogs-description',
		'procedures-for-cats-title',
		'procedures-for-cats-description',
	],
	'dogs-page': section,
	'cats-page': section,
	'masters-page': section,
	'vacancies-page': page,
	reviews: [
		'title',
		'rating',
		'amount',
		'personal-rating',
		'personal-amount',
		'clean-rating',
		'clean-amount',
	],
}
export const types = Object.keys(constantNames)
export const names = [...new Set(Object.values(constantNames).flat())]
