// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Overview } from './Overview'
import {
  catalogNumbers,
  galleryCopy,
  selectShowcaseNumbers,
} from './template-content'
import { overviewCopy, publicLanguages } from './content'

describe('public Homepage', () => {
  it('features a stable selection of eight distinct catalog templates', () => {
    const showcase = selectShowcaseNumbers()
    expect(showcase).toHaveLength(8)
    expect(new Set(showcase).size).toBe(8)
    expect(catalogNumbers).toEqual(expect.arrayContaining([...showcase]))
    expect(selectShowcaseNumbers()).toEqual(showcase)
  })

  for (const base of ['/', '/__pages-e2e__/']) {
    it.each(publicLanguages)(
      `renders %s under ${base} without private storage`,
      (language) => {
        const storage = vi
          .spyOn(window, 'localStorage', 'get')
          .mockImplementation(() => {
            throw new Error('Private storage accessed')
          })
        try {
          const showcase = selectShowcaseNumbers()
          const source = renderToStaticMarkup(
            <Overview base={base} language={language} showcase={showcase} />,
          )
          const page = new DOMParser().parseFromString(source, 'text/html')
          const localizedBase = language === 'en' ? base : `${base}${language}/`
          const canonical = `https://siravuno.com${localizedBase}`
          expect(page.documentElement.lang).toBe(language)
          expect(page.documentElement.dir).toBe(
            language === 'ar' ? 'rtl' : 'ltr',
          )
          expect(page.title).toBe(overviewCopy[language].title)
          expect(
            page.querySelector('link[rel="canonical"]')?.getAttribute('href'),
          ).toBe(canonical)
          const schemas = Array.from(
            page.querySelectorAll('head > script[type="application/ld+json"]'),
            (script) => JSON.parse(script.textContent!),
          )
          const hasSiteName = base === '/' && language === 'en'
          expect(schemas.map((schema) => schema['@type'])).toEqual(
            hasSiteName ? ['WebApplication', 'WebSite'] : ['WebApplication'],
          )
          if (hasSiteName)
            expect(schemas[1]).toEqual({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Siravuno',
              url: 'https://siravuno.com/',
            })
          expect(
            page
              .querySelector('meta[property="og:url"]')
              ?.getAttribute('content'),
          ).toBe(canonical)
          expect(
            Array.from(page.querySelectorAll('link[rel="alternate"]'), (link) =>
              link.getAttribute('href'),
            ),
          ).toEqual([
            `https://siravuno.com${base}`,
            `https://siravuno.com${base}fr/`,
            `https://siravuno.com${base}ar/`,
          ])
          const header = page.querySelector('header.app-header')
          const brand = header?.querySelector('a.brand')
          expect(brand?.querySelector('bdi')?.textContent).toBe('Siravuno')
          const icon = brand?.querySelector('img')
          expect(icon?.getAttribute('src')).toBe(
            `${base}images/siravuno-icon.webp`,
          )
          expect(icon?.getAttribute('alt')).toBe('')
          expect(
            header
              ?.querySelector('a.button-primary.button-compact')
              ?.getAttribute('href'),
          ).toBe(`${base}builder/`)
          expect(header?.querySelector('summary')?.textContent).toContain(
            { en: 'English', fr: 'Français', ar: 'العربية' }[language],
          )
          expect(
            Array.from(header?.querySelectorAll('a[hreflang]') ?? [], (link) =>
              link.getAttribute('href'),
            ),
          ).toEqual([`${base}`, `${base}fr/`, `${base}ar/`])
          const hero = page.querySelector('.home-hero .home-frame')!
          expect(hero.querySelector('h1')?.textContent).toBe(
            {
              en: 'Free CV builder',
              fr: 'Créateur de CV gratuit',
              ar: 'منشئ سيرة ذاتية مجاني',
            }[language],
          )
          expect(hero.firstElementChild?.className).toBe('home-hero-copy')
          const artwork = hero.querySelector('img.home-hero-art')
          expect(artwork).toBe(hero.lastElementChild)
          expect(artwork?.getAttribute('src')).toBe(
            `${base}images/home-hero.webp`,
          )
          expect(artwork?.getAttribute('alt')).toBe('')
          expect(artwork?.getAttribute('width')).toBe('864')
          expect(artwork?.getAttribute('height')).toBe('1152')
          expect(artwork?.getAttribute('fetchpriority')).toBe('high')
          expect(
            Array.from(hero.querySelectorAll('a'), (link) =>
              link.getAttribute('href'),
            ),
          ).toEqual([`${base}builder/`])
          const cards = page.querySelectorAll('[data-template-preview]')
          expect(cards).toHaveLength(8)
          cards.forEach((card, index) => {
            expect(card.getAttribute('href')).toBe(
              `${base}builder/?template=${showcase[index]}`,
            )
            expect(card.getAttribute('data-template-label')).toBeTruthy()
            expect(card.getAttribute('aria-label')).toContain(
              galleryCopy[language].useTemplate,
            )
          })
          const dialog = page.querySelector('dialog.template-preview')!
          expect(dialog.hasAttribute('open')).toBe(false)
          expect(
            dialog
              .querySelector('[data-template-close]')
              ?.getAttribute('aria-label'),
          ).toBe(galleryCopy[language].closePreview)
          expect(dialog.querySelector('[data-template-use]')?.textContent).toBe(
            galleryCopy[language].useTemplate,
          )
          expect(
            page.querySelector('.home-showcase > a')?.getAttribute('href'),
          ).toBe(`${localizedBase}templates/`)
          expect(
            Array.from(
              page.querySelectorAll('[data-template-number]'),
              (item) => item.getAttribute('data-template-number'),
            ),
          ).toEqual(showcase)
          expect(
            page.querySelectorAll('.home-showcase img[loading="lazy"]'),
          ).toHaveLength(8)
          const footer = page.querySelector('footer')!
          expect(footer.querySelector('img')?.getAttribute('src')).toBe(
            `${base}images/siravuno-icon-white.webp`,
          )
          const footerNav = footer.querySelector('nav')!
          expect(footerNav.getAttribute('aria-label')).toBeTruthy()
          expect(
            Array.from(footerNav.querySelectorAll('ul'), (list) =>
              Array.from(
                list.querySelectorAll('a'),
                (link) => link.textContent,
              ),
            ),
          ).toEqual(
            {
              en: [
                ['CV builder', 'Templates'],
                ['Help', 'Privacy', 'Terms of Service', 'Contact'],
              ],
              fr: [
                ['Créateur de CV', 'Modèles'],
                [
                  'Aide',
                  'Confidentialité',
                  'Conditions d’utilisation',
                  'Contact',
                ],
              ],
              ar: [
                ['منشئ السيرة الذاتية', 'القوالب'],
                ['المساعدة', 'الخصوصية', 'شروط الخدمة', 'التواصل'],
              ],
            }[language],
          )
          expect(
            Array.from(footer.querySelectorAll('a'), (link) =>
              link.getAttribute('href'),
            ),
          ).toEqual([
            localizedBase,
            `${base}builder/`,
            `${localizedBase}templates/`,
            `${localizedBase}help/`,
            `${localizedBase}privacy/`,
            `${localizedBase}terms/`,
            `${localizedBase}contact/`,
          ])
          const rights = {
            en: 'All rights reserved.',
            fr: 'Tous droits réservés.',
            ar: 'جميع الحقوق محفوظة.',
          }
          expect(
            footer.querySelector('.public-footer-bottom p')?.textContent,
          ).toBe(
            `© ${new Date().getUTCFullYear()} Siravuno. ${rights[language]}`,
          )
          const scripts = page.querySelectorAll(
            'script:not([type="application/ld+json"])',
          )
          expect(scripts).toHaveLength(1)
          expect(scripts[0]?.getAttribute('src')).toBe(
            `${base}template-preview.js`,
          )
          expect(scripts[0]?.hasAttribute('defer')).toBe(true)
          expect(storage).not.toHaveBeenCalled()
        } finally {
          storage.mockRestore()
        }
      },
    )
  }

  it('escapes structured data without changing its value', () => {
    const previous = overviewCopy.en.description
    const description = 'Example </script><script>alert(1)</script>'
    try {
      overviewCopy.en.description = description
      const page = new DOMParser().parseFromString(
        renderToStaticMarkup(<Overview base="/" language="en" showcase={[]} />),
        'text/html',
      )
      expect(page.querySelectorAll('script')).toHaveLength(3)
      expect(
        JSON.parse(page.querySelector('script')!.textContent!).description,
      ).toBe(description)
    } finally {
      overviewCopy.en.description = previous
    }
  })
})
