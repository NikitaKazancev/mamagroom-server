import { join } from 'node:path'

export const STATIC_ROOT = join(process.cwd(), 'static')
export const IMAGE_ROOT = Symbol('IMAGE_ROOT')
export const PAGES = ['home', 'masters', 'dogs', 'cats', 'vacancies'] as const
export type Page = (typeof PAGES)[number]
export type PagePath = `pages/${Page}`
export type ImageFolder = 'masters' | 'values' | 'main-slider' | 'breeds'
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024
