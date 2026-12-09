// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Overview } from './Overview'
import { Help } from './Help'
import { TemplatePages } from './TemplatePages'
import {
  overviewCopy,
  previewFilename,
  productContactCopy,
  productUpdateCopy,
  publicLanguages,
} from './content'
import { helpCopy } from './help-content'
import { privacyCopy } from './privacy-content'
import {
  galleryCopy,
  publicPagePaths,
  publicTemplateNumbers,
} from './template-content'

describe('public overview', () => {
  it.each(
    publicLanguages.flatMap((language) =>
      ['/', '/__pages-e2e__/'].map((base) => ({ language, base })),
    ),
  )(
    'renders meaningful $language static HTML under $base without accessing storage',
    ({ base, language }) => {
      const storage = vi
        .spyOn(window, 'localStorage', 'get')
        .mockImplementation(() => {
          throw new Error('Public pages must not access private storage')
        })
      try {
        const html = renderToStaticMarkup(
          <Overview base={base} language={language} />,
        )
        const parsed = new DOMParser().parseFromString(html, 'text/html')
        expect(parsed.querySelector('h1')?.textContent).toBe(
          overviewCopy[language].heading,
        )
        expect(parsed.title).toBe(overviewCopy[language].title)
        expect(
          parsed
            .querySelector('meta[property="og:title"]')
            ?.getAttribute('content'),
        ).toBe(parsed.title)
        expect(
          parsed
            .querySelector('meta[property="og:url"]')
            ?.getAttribute('content'),
        ).toBe(`https://siravuno.com${base}${language}/`)
        expect(
          parsed
            .querySelector('meta[property="og:image"]')
            ?.getAttribute('content'),
        ).toBe(
          `https://siravuno.com${base}public-preview/${previewFilename(language)}`,
        )
        expect(
          parsed
            .querySelector('meta[name="description"]')
            ?.getAttribute('content'),
        ).toBe(overviewCopy[language].description)
        expect(parsed.documentElement.lang).toBe(language)
        expect(parsed.documentElement.dir).toBe(
          language === 'ar' ? 'rtl' : 'ltr',
        )
        expect(
          parsed.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        ).toBe(`https://siravuno.com${base}${language}/`)
        expect(
          Array.from(parsed.querySelectorAll('link[rel="alternate"]')).map(
            (link) => [
              link.getAttribute('hreflang'),
              link.getAttribute('href'),
            ],
          ),
        ).toEqual(
          publicLanguages.map((alternative) => [
            alternative,
            `https://siravuno.com${base}${alternative}/`,
          ]),
        )
        expect(
          parsed
            .querySelector('nav a[aria-current="page"]')
            ?.getAttribute('href'),
        ).toBe(`${base}${language}/`)
        expect(
          Array.from(parsed.querySelectorAll('nav a')).map((link) =>
            link.getAttribute('href'),
          ),
        ).toEqual(
          publicLanguages.map((alternative) => `${base}${alternative}/`),
        )
        const scripts = parsed.querySelectorAll('script')
        expect(scripts).toHaveLength(1)
        const structuredData = scripts[0]!
        expect(structuredData.getAttributeNames()).toEqual(['type'])
        expect(structuredData.type).toBe('application/ld+json')
        expect(structuredData.parentElement?.tagName).toBe('HEAD')
        expect(JSON.parse(structuredData.textContent!)).toEqual({
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          '@id': `https://siravuno.com${base}#application`,
          name: 'Siravuno',
          description: overviewCopy[language].description,
          inLanguage: ['en', 'fr', 'ar'],
          url: `https://siravuno.com${base}`,
        })
        expect(parsed.querySelector('img')?.getAttribute('src')).toBe(
          `${base}public-preview/${previewFilename(language).slice(0, -4)}-900.webp`,
        )
        expect(parsed.querySelector('img')?.getAttribute('loading')).toBe(
          'eager',
        )
        expect(parsed.querySelector('source')?.getAttribute('sizes')).toBe(
          '(max-width: 640px) 270px, 290px',
        )
        expect(parsed.querySelector('link[as="image"]')).toBeNull()
        expect(
          parsed.querySelector('.builder-link')?.getAttribute('href'),
        ).toBe(base)
        expect(parsed.querySelector('main')?.textContent).toContain('JSON')
        expect(parsed.querySelector('.introduction')?.textContent).toContain(
          overviewCopy[language].pricingNote,
        )
        for (const text of [
          overviewCopy[language].lead,
          overviewCopy[language].languageNote,
          ...overviewCopy[language].facts.map((fact) => fact.body),
          ...overviewCopy[language].storage,
          overviewCopy[language].exportNote,
        ]) {
          expect(parsed.querySelector('main')?.textContent).toContain(text)
        }
        expect(parsed.querySelector('.storage-copy')?.textContent).toContain(
          'Google Analytics',
        )
        const contact = parsed.getElementById('contact-heading')?.parentElement
        expect(contact?.querySelector('bdi')?.textContent).toBe(
          'youssef bouhlal',
        )
        expect(contact?.querySelector('bdi')?.getAttribute('dir')).toBe('ltr')
        const email = contact?.querySelector('a')
        expect(email?.getAttribute('href')).toBe('mailto:contact@siravuno.com')
        expect(email?.textContent).toBe('contact@siravuno.com')
        expect(email?.getAttribute('dir')).toBe('ltr')
        for (const text of Object.values(productContactCopy[language]))
          expect(contact?.textContent).toContain(text)
        expect(parsed.querySelector('form')).toBeNull()
        const updates = parsed.querySelector('main > #updates')
        const update = productUpdateCopy[language]
        expect(updates?.getAttribute('aria-labelledby')).toBe('updates-heading')
        expect(updates?.querySelector('h2')?.textContent).toBe(update.heading)
        expect(updates?.querySelectorAll('article')).toHaveLength(1)
        const entry = updates?.querySelector('article')
        expect(entry?.getAttribute('aria-labelledby')).toBe('update-title')
        expect(entry?.querySelector('h3')?.textContent).toBe(update.title)
        expect(entry?.querySelector('time')?.getAttribute('datetime')).toBe(
          '2026-11-28',
        )
        expect(entry?.querySelector('time')?.textContent).toBe(update.date)
        expect(entry?.querySelector('p:last-child')?.textContent).toBe(
          update.body,
        )
        for (const [path, heading] of [
          ['help', helpCopy[language].heading],
          ['privacy', privacyCopy[language].heading],
        ]) {
          expect(
            parsed.querySelector(`footer a[href="${base}${language}/${path}/"]`)
              ?.textContent,
          ).toBe(heading)
        }
        expect(storage).not.toHaveBeenCalled()
      } finally {
        storage.mockRestore()
      }
    },
  )

  it('preserves JSON text without allowing HTML to escape the data block', () => {
    const description =
      '</script><script src="https://example.invalid/"></script><!-- & "quoted"'
    const originalDescription = overviewCopy.en.description
    overviewCopy.en.description = description
    try {
      const parsed = new DOMParser().parseFromString(
        renderToStaticMarkup(<Overview base="/" />),
        'text/html',
      )
      const scripts = parsed.querySelectorAll('script')
      expect(scripts).toHaveLength(1)
      expect(scripts[0]?.getAttributeNames()).toEqual(['type'])
      expect(scripts[0]?.type).toBe('application/ld+json')
      expect(scripts[0]?.textContent).not.toContain('<')
      expect(JSON.parse(scripts[0]!.textContent!).description).toBe(description)
      expect(parsed.querySelector('main h1')?.textContent).toBe(
        overviewCopy.en.heading,
      )
    } finally {
      overviewCopy.en.description = originalDescription
    }
  })

  it.each(publicLanguages)(
    'contains no effects that read or change a visitor draft on %s browser render',
    (language) => {
      const getItem = vi.spyOn(Storage.prototype, 'getItem')
      const setItem = vi.spyOn(Storage.prototype, 'setItem')
      const removeItem = vi.spyOn(Storage.prototype, 'removeItem')
      const { unmount } = render(<Overview base="/" language={language} />)
      window.dispatchEvent(new Event('pagehide'))
      document.dispatchEvent(new Event('visibilitychange'))
      expect(getItem).not.toHaveBeenCalled()
      expect(setItem).not.toHaveBeenCalled()
      expect(removeItem).not.toHaveBeenCalled()
      unmount()
      vi.restoreAllMocks()
    },
  )
})

describe('public social metadata', () => {
  it.each(
    publicLanguages.flatMap((language) =>
      ['/', '/__pages-e2e__/'].flatMap((base) =>
        publicPagePaths.map((path) => ({ language, base, path })),
      ),
    ),
  )(
    'matches the static $language/$path page under $base',
    ({ language, base, path }) => {
      const number = publicTemplateNumbers.find(
        (candidate) => path === `templates/${candidate}/`,
      )
      const element = path.startsWith('templates/') ? (
        <TemplatePages base={base} language={language} number={number} />
      ) : path === 'help/' || path === 'privacy/' ? (
        <Help
          base={base}
          language={language}
          page={path === 'help/' ? 'help' : 'privacy'}
        />
      ) : (
        <Overview base={base} language={language} />
      )
      const storage = vi
        .spyOn(window, 'localStorage', 'get')
        .mockImplementation(() => {
          throw new Error('Social metadata must not access private storage')
        })
      try {
        const parsed = new DOMParser().parseFromString(
          renderToStaticMarkup(element),
          'text/html',
        )
        const filename = previewFilename(language, number)
        const image = readFileSync(`public/public-preview/${filename}`)
        const imageAlt = number
          ? galleryCopy[language].templates[number].imageAlt
          : overviewCopy[language].imageAlt
        const expected = {
          'og:type': 'website',
          'og:site_name': 'Siravuno',
          'og:title': parsed.title,
          'og:description': parsed
            .querySelector('meta[name="description"]')
            ?.getAttribute('content'),
          'og:url': parsed
            .querySelector('link[rel="canonical"]')
            ?.getAttribute('href'),
          'og:image': `https://siravuno.com${base}public-preview/${filename}`,
          'og:image:type': 'image/png',
          'og:image:width': String(image.readUInt32BE(16)),
          'og:image:height': String(image.readUInt32BE(20)),
          'og:image:alt': imageAlt,
          'twitter:card': 'summary',
          'twitter:title': parsed.title,
          'twitter:description': parsed
            .querySelector('meta[name="description"]')
            ?.getAttribute('content'),
          'twitter:image': `https://siravuno.com${base}public-preview/${filename}`,
          'twitter:image:alt': imageAlt,
        }
        for (const [name, content] of Object.entries(expected)) {
          const nodes = parsed.querySelectorAll(
            `meta[${name.startsWith('og:') ? 'property' : 'name'}="${name}"]`,
          )
          expect(nodes, name).toHaveLength(1)
          expect(nodes[0]?.getAttribute('content'), name).toBe(content)
        }
        const scripts = parsed.querySelectorAll('script')
        expect(scripts).toHaveLength(path === '' ? 1 : 0)
        if (path === '') {
          expect(scripts[0]?.type).toBe('application/ld+json')
          expect(scripts[0]?.getAttributeNames()).toEqual(['type'])
        }
        expect(storage).not.toHaveBeenCalled()
      } finally {
        storage.mockRestore()
      }
    },
  )
})
