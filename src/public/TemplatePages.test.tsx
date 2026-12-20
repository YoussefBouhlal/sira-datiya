// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { TemplatePages } from './TemplatePages'
import { overviewCopy, previewFilename, publicLanguages } from './content'
import { galleryCopy, publicTemplateNumbers } from './template-content'
import { templateRegistry } from '../templates/registry'

describe('public template pages', () => {
  for (const language of publicLanguages) {
    for (const base of ['/', '/__pages-e2e__/']) {
      it.each([undefined, ...publicTemplateNumbers])(
        `renders ${language} template page %s under ${base} without private storage`,
        (number) => {
          const storage = vi
            .spyOn(window, 'localStorage', 'get')
            .mockImplementation(() => {
              throw new Error('Private storage accessed')
            })
          try {
            const html = renderToStaticMarkup(
              <TemplatePages base={base} language={language} number={number} />,
            )
            const parsed = new DOMParser().parseFromString(html, 'text/html')
            const path = number ? `templates/${number}/` : 'templates/'
            expect(parsed.documentElement.lang).toBe(language)
            expect(parsed.documentElement.dir).toBe(
              language === 'ar' ? 'rtl' : 'ltr',
            )
            expect(parsed.querySelector('h1')?.textContent).toBe(
              number
                ? galleryCopy[language].templates[number].name
                : galleryCopy[language].heading,
            )
            expect(parsed.title).toBe(
              number
                ? `${galleryCopy[language].templates[number].name} | ${galleryCopy[language].heading}`
                : galleryCopy[language].heading,
            )
            expect(
              parsed
                .querySelector('meta[name="description"]')
                ?.getAttribute('content'),
            ).toBe(
              number
                ? galleryCopy[language].templates[number].description
                : galleryCopy[language].description,
            )
            expect(
              parsed
                .querySelector('link[rel="canonical"]')
                ?.getAttribute('href'),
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
            expect(parsed.querySelector('script')).toBeNull()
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
            const action = parsed.querySelector('.export-section .builder-link')
            expect(action?.getAttribute('href')).toBe(
              number ? `${base}builder/?template=${number}` : `${base}builder/`,
            )
            if (number)
              expect(action?.textContent).toContain(
                galleryCopy[language].useTemplate,
              )
            expect(parsed.querySelector('main')?.textContent).toContain(
              galleryCopy[language].applyNote,
            )
            expect(
              Array.from(parsed.querySelectorAll('.export-section p')).map(
                (paragraph) => paragraph.textContent,
              ),
            ).toContain(overviewCopy[language].exportNote)
            if (number) {
              expect(
                Array.from(
                  parsed.querySelectorAll('.template-guidance h2'),
                ).map((heading) => heading.textContent),
              ).toContain(galleryCopy[language].limitationHeading)
              expect(
                Array.from(parsed.querySelectorAll('.template-guidance p')).map(
                  (paragraph) => paragraph.textContent,
                ),
              ).toContain(galleryCopy[language].templates[number].limitation)
            }
            if (!number) {
              const numbers = templateRegistry.templates.map(({ name }) => name)
              expect(
                Array.from(
                  parsed.querySelectorAll('.catalog-actions .builder-link'),
                  (link) => link.getAttribute('href'),
                ),
              ).toEqual(
                numbers.map(
                  (candidate) => `${base}builder/?template=${candidate}`,
                ),
              )
              expect(
                Array.from(
                  parsed.querySelectorAll(
                    '.catalog-actions a:not(.builder-link)',
                  ),
                  (link) => link.getAttribute('href'),
                ),
              ).toEqual(
                publicTemplateNumbers.map(
                  (candidate) =>
                    `${base}${language === 'en' ? '' : `${language}/`}templates/${candidate}/`,
                ),
              )
              expect(
                Array.from(
                  parsed.querySelectorAll('.template-grid img'),
                  (image) => image.getAttribute('src'),
                ),
              ).toEqual(
                numbers.map(
                  (candidate) =>
                    `${base}builder-thumbnails/${language}-${candidate}-640.webp`,
                ),
              )
            } else
              for (const image of parsed.querySelectorAll('main img')) {
                expect(image.getAttribute('src')).toBe(
                  `${base}public-preview/${previewFilename(language, number).slice(0, -4)}-900.webp`,
                )
                const filename = image.getAttribute('src')!.split('/').pop()!
                const stem = filename.slice(0, -9)
                const source = image.parentElement?.querySelector('source')
                expect(source?.getAttribute('type')).toBe('image/webp')
                expect(source?.getAttribute('srcset')).toBe(
                  [480, 900, 1240]
                    .map(
                      (width) =>
                        `${base}public-preview/${stem}-${width}.webp ${width}w`,
                    )
                    .join(', '),
                )
                expect(source?.getAttribute('sizes')).toBeTruthy()
                expect(
                  parsed.querySelector(
                    `link[as="image"]:not([href="${base}images/siravuno-icon.webp"])`,
                  ),
                ).toBeNull()
                expect(image.getAttribute('width')).toBe('900')
                expect(image.getAttribute('height')).toBe('1273')
                expect(image.getAttribute('alt')).toBe(
                  galleryCopy[language].templates[
                    publicTemplateNumbers.find((candidate) =>
                      filename.includes(candidate),
                    )!
                  ].imageAlt,
                )
                expect(image.getAttribute('loading')).toBe('eager')
                expect(image.getAttribute('fetchpriority')).toBe('high')
                const png = readFileSync(`public/public-preview/${stem}.png`)
                for (const width of [480, 900, 1240]) {
                  const bytes = readFileSync(
                    `public/public-preview/${stem}-${width}.webp`,
                  )
                  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
                  expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
                  expect(bytes.length).toBeLessThan(png.length)
                }
              }
            expect(storage).not.toHaveBeenCalled()
          } finally {
            storage.mockRestore()
          }
        },
      )
    }
  }
})
