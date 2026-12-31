// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { TemplatePages } from './TemplatePages'
import { publicLanguages } from './content'
import { galleryCopy } from './template-content'
import { templateRegistry } from '../templates/registry'

const expectedTitles = {
  en: 'CV Templates for English, French and Arabic | Siravuno',
  fr: 'Modèles de CV en français, en anglais et en arabe | Siravuno',
  ar: 'قوالب سيرة ذاتية بالعربية والإنجليزية والفرنسية | Siravuno',
}

describe('public template pages', () => {
  for (const language of publicLanguages) {
    for (const base of ['/', '/__pages-e2e__/']) {
      it(`renders the ${language} gallery under ${base} without private storage`, () => {
        const storage = vi
          .spyOn(window, 'localStorage', 'get')
          .mockImplementation(() => {
            throw new Error('Private storage accessed')
          })
        try {
          const html = renderToStaticMarkup(
            <TemplatePages base={base} language={language} />,
          )
          const parsed = new DOMParser().parseFromString(html, 'text/html')
          const path = 'templates/'
          expect(parsed.documentElement.lang).toBe(language)
          expect(parsed.documentElement.dir).toBe(
            language === 'ar' ? 'rtl' : 'ltr',
          )
          expect(parsed.querySelector('h1')?.textContent).toBe(
            galleryCopy[language].heading,
          )
          expect(parsed.title).toBe(expectedTitles[language])
          for (const selector of [
            'meta[property="og:title"]',
            'meta[name="twitter:title"]',
          ]) {
            expect(
              parsed.querySelector(selector)?.getAttribute('content'),
            ).toBe(expectedTitles[language])
          }
          expect(
            parsed
              .querySelector('meta[name="description"]')
              ?.getAttribute('content'),
          ).toBe(galleryCopy[language].description)
          expect(
            parsed.querySelector('link[rel="canonical"]')?.getAttribute('href'),
          ).toBe(
            `https://siravuno.com${base}${language === 'en' ? '' : `${language}/`}${path}`,
          )
          expect(
            Array.from(parsed.querySelectorAll('link[rel="alternate"]')).map(
              (link) => link.getAttribute('href'),
            ),
          ).toEqual(
            publicLanguages.map(
              (alternative) =>
                `https://siravuno.com${base}${alternative === 'en' ? '' : `${alternative}/`}${path}`,
            ),
          )
          expect(
            Array.from(parsed.querySelectorAll('.language-options a')).map(
              (link) => link.getAttribute('href'),
            ),
          ).toEqual(
            publicLanguages.map(
              (alternative) =>
                `${base}${alternative === 'en' ? '' : `${alternative}/`}${path}`,
            ),
          )
          expect(parsed.querySelector('script')?.getAttribute('src')).toBe(
            `${base}template-preview.js`,
          )
          expect(parsed.querySelector('script')?.hasAttribute('defer')).toBe(
            true,
          )
          expect(
            parsed
              .querySelector('link[rel="stylesheet"]')
              ?.getAttribute('href'),
          ).toBe(`${base}${language}/overview.css`)
          expect(
            parsed
              .querySelector(
                'header.app-header a.button-primary.button-compact',
              )
              ?.getAttribute('href'),
          ).toBe(`${base}builder/`)
          expect(parsed.querySelector('.export-section')).toBeNull()
          expect(parsed.querySelector('.template-breadcrumb')).toBeNull()
          expect(parsed.querySelector('.template-grid p')).toBeNull()
          expect(
            parsed
              .querySelector('.template-grid')
              ?.classList.contains('showcase-grid'),
          ).toBe(true)
          expect(
            parsed
              .querySelector('[data-template-close]')
              ?.getAttribute('aria-label'),
          ).toBe(galleryCopy[language].closePreview)
          expect(parsed.querySelector('[data-template-use]')?.textContent).toBe(
            galleryCopy[language].useTemplate,
          )
          expect(parsed.querySelector('dialog')?.hasAttribute('open')).toBe(
            false,
          )
          const numbers = templateRegistry.templates.map(({ name }) => name)
          expect(
            Array.from(
              parsed.querySelectorAll('[data-template-preview]'),
              (link) => link.getAttribute('href'),
            ),
          ).toEqual(
            numbers.map((candidate) => `${base}builder/?template=${candidate}`),
          )
          expect(
            Array.from(
              parsed.querySelectorAll('.catalog-actions a:not(.builder-link)'),
              (link) => link.getAttribute('href'),
            ),
          ).toEqual([])
          expect(
            Array.from(parsed.querySelectorAll('.template-grid img'), (image) =>
              image.getAttribute('src'),
            ),
          ).toEqual(
            numbers.map(
              (candidate) =>
                `${base}builder-thumbnails/${language}-${candidate}-640.webp`,
            ),
          )
          expect(parsed.querySelector('a[href*="templates/001/"]')).toBeNull()
          expect(storage).not.toHaveBeenCalled()
        } finally {
          storage.mockRestore()
        }
      })
    }
  }
})
