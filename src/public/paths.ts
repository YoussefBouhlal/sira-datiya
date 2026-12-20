import type { PublicLanguage } from './content.ts'

export function publicPagePath(
  base: string,
  language: PublicLanguage,
  path = '',
) {
  return `${base}${language === 'en' ? '' : `${language}/`}${path}`
}

export function homepagePath(base: string, language: PublicLanguage) {
  return publicPagePath(base, language)
}

export function builderPath(base: string, templateNumber?: string) {
  return `${base}builder/${templateNumber ? `?template=${encodeURIComponent(templateNumber)}` : ''}`
}
