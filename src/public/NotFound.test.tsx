// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { NotFound } from './NotFound'
import { publicLanguages } from './content'

it.each(['/', '/__pages-e2e__/'])(
  'renders English by default and selects the public page language under %s without storage',
  (base) => {
    const storage = vi
      .spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => {
        throw new Error('Private storage accessed')
      })
    try {
      const parsed = new DOMParser().parseFromString(
        renderToStaticMarkup(<NotFound base={base} />),
        'text/html',
      )
      expect(parsed.documentElement.lang).toBe('en')
      expect(parsed.documentElement.dir).toBe('ltr')
      expect(parsed.title).toBe('404 - Page not found | Siravuno')
      expect(parsed.querySelectorAll('main > :not([hidden]) h1')).toHaveLength(
        1,
      )
      expect(
        parsed.querySelector('meta[name="robots"]')?.getAttribute('content'),
      ).toBe('noindex')
      expect(
        parsed.querySelector('link[rel="canonical"], link[rel="alternate"]'),
      ).toBeNull()
      expect(
        parsed.querySelector('link[rel="stylesheet"]')?.getAttribute('href'),
      ).toBe(`${base}en/overview.css`)
      const header = parsed.querySelector('header.app-header')
      expect(
        header
          ?.querySelector('a.button-primary.button-compact')
          ?.getAttribute('href'),
      ).toBe(`${base}builder/`)
      expect(
        header?.querySelector('.language-control')?.hasAttribute('hidden'),
      ).toBe(true)
      expect(
        Array.from(header?.querySelectorAll('button[lang]') ?? [], (button) =>
          button.getAttribute('lang'),
        ),
      ).toEqual(publicLanguages)
      expect(header?.querySelector('.language-options a')).toBeNull()
      for (const language of publicLanguages) {
        const section = parsed.querySelector(`main > [lang="${language}"]`)!
        expect(section.hasAttribute('hidden')).toBe(language !== 'en')
        expect(section.getAttribute('dir')).toBe(
          language === 'ar' ? 'rtl' : 'ltr',
        )
        expect(
          section.querySelector('.builder-link')?.getAttribute('href'),
        ).toBe(`${base}builder/`)
        expect(
          section.querySelector('.not-found-overview')?.getAttribute('href'),
        ).toBe(language === 'en' ? base : `${base}${language}/`)
      }
      const script = parsed.querySelector('script')!
      expect(script.hasAttribute('src')).toBe(false)
      const selectLanguage = new Function(
        'document',
        'window',
        script.textContent,
      )
      const cases = [
        [`${base}missing/fr/`, 'en', 'ltr', 'Page not found'],
        [`${base}fr/help/missing/`, 'fr', 'ltr', 'Page introuvable'],
        [`${base}ar/templates/999/`, 'ar', 'rtl', 'الصفحة غير موجودة'],
      ]
      for (const [pathname, language, direction, heading] of cases) {
        const document = new DOMParser().parseFromString(
          renderToStaticMarkup(<NotFound base={base} />),
          'text/html',
        )
        selectLanguage(document, { location: { pathname } })
        expect(document.documentElement.lang).toBe(language)
        expect(document.documentElement.dir).toBe(direction)
        expect(document.title).toBe(`404 - ${heading} | Siravuno`)
        expect(
          document.querySelector('main > :not([hidden]) h1')?.textContent,
        ).toBe(`404 ${heading}`)
        expect(document.querySelector('.brand')?.getAttribute('href')).toBe(
          language === 'en' ? base : `${base}${language}/`,
        )
      }
      expect(storage).not.toHaveBeenCalled()
    } finally {
      storage.mockRestore()
    }
  },
)
