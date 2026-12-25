// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Help } from './Help'
import { productContactCopy, publicLanguages } from './content'
import { helpCopy } from './help-content'
import { privacyCopy } from './privacy-content'
import { termsCopy } from './terms-content'
import { contactCopy } from './contact-content'

describe('public help pages', () => {
  for (const page of ['help', 'privacy', 'terms', 'contact'] as const) {
    for (const language of publicLanguages) {
      const copy = {
        help: helpCopy,
        privacy: privacyCopy,
        terms: termsCopy,
        contact: contactCopy,
      }[page][language]
      for (const base of ['/', '/__pages-e2e__/']) {
        it(`renders ${language} ${page} under ${base} without private storage`, () => {
          const storage = vi
            .spyOn(window, 'localStorage', 'get')
            .mockImplementation(() => {
              throw new Error('Private storage accessed')
            })
          try {
            const parsed = new DOMParser().parseFromString(
              renderToStaticMarkup(
                <Help base={base} language={language} page={page} />,
              ),
              'text/html',
            )
            expect(parsed.documentElement.lang).toBe(language)
            expect(parsed.documentElement.dir).toBe(
              language === 'ar' ? 'rtl' : 'ltr',
            )
            expect(parsed.title).toBe(copy.heading)
            expect(parsed.querySelector('h1')?.textContent).toBe(parsed.title)
            expect(
              parsed
                .querySelector('meta[name="description"]')
                ?.getAttribute('content'),
            ).toBe(copy.description)
            expect(
              parsed
                .querySelector('link[rel="canonical"]')
                ?.getAttribute('href'),
            ).toBe(
              `https://siravuno.com${base}${language === 'en' ? '' : `${language}/`}${page}/`,
            )
            expect(
              Array.from(parsed.querySelectorAll('link[rel="alternate"]')).map(
                (link) => link.getAttribute('href'),
              ),
            ).toEqual(
              publicLanguages.map(
                (alternative) =>
                  `https://siravuno.com${base}${alternative === 'en' ? '' : `${alternative}/`}${page}/`,
              ),
            )
            expect(
              Array.from(parsed.querySelectorAll('.language-options a')).map(
                (link) => link.getAttribute('href'),
              ),
            ).toEqual(
              publicLanguages.map(
                (alternative) =>
                  `${base}${alternative === 'en' ? '' : `${alternative}/`}${page}/`,
              ),
            )
            expect(
              parsed
                .querySelector('link[rel="stylesheet"]')
                ?.getAttribute('href'),
            ).toBe(`${base}${language}/overview.css`)
            for (const link of parsed.querySelectorAll('.builder-link'))
              expect(link.getAttribute('href')).toBe(`${base}builder/`)
            for (const section of copy.sections) {
              const target = parsed.getElementById(section.id)
              expect(
                (page === 'help' ? target?.previousElementSibling : target)
                  ?.textContent,
              ).toBe(section.heading)
              for (const paragraph of section.paragraphs)
                expect(parsed.querySelector('main')?.textContent).toContain(
                  paragraph,
                )
            }
            expect(parsed.querySelector('script')).toBeNull()
            expect(
              parsed.querySelector(
                `footer a[href="${base}${language === 'en' ? '' : `${language}/`}terms/"]`,
              ),
            ).not.toBeNull()
            if (page === 'terms') {
              expect(parsed.getElementById('draft')).toBeNull()
              expect(
                parsed.getElementById('effective-date')?.parentElement
                  ?.textContent,
              ).toContain(
                {
                  en: 'December 25, 2026',
                  fr: '25 décembre 2026',
                  ar: '25 ديسمبر 2026',
                }[language],
              )
              expect(parsed.querySelector('main')?.textContent).not.toMatch(
                /draft|projet|مسودة|pending legal review|avant publication|قبل النشر/i,
              )
              expect(copy.description).not.toMatch(/draft|projet|مسودة/i)
              expect(
                parsed
                  .getElementById('storage')
                  ?.parentElement?.querySelector('a')
                  ?.getAttribute('href'),
              ).toBe(
                `${base}${language === 'en' ? '' : `${language}/`}privacy/`,
              )
              expect(
                termsCopy[language].sections.map((section) => section.id),
              ).toEqual(termsCopy.en.sections.map((section) => section.id))
            }
            expect(parsed.querySelector('.template-breadcrumb')).toBeNull()
            expect(parsed.querySelector('.help-contents')).toBeNull()
            if (page === 'help') {
              const disclosures = parsed.querySelectorAll('.help-faq details')
              expect(disclosures).toHaveLength(copy.sections.length)
              for (const [index, disclosure] of Array.from(
                disclosures,
              ).entries()) {
                expect(disclosure.getAttribute('name')).toBe('help-faq')
                expect(disclosure.hasAttribute('open')).toBe(index === 0)
                expect(
                  disclosure.querySelector('summary h2')?.textContent,
                ).toBe(copy.sections[index]?.heading)
              }
              expect(copy.sections.map((section) => section.id)).toEqual([
                'saving',
                'backup',
                'restore',
                'pdf',
                'language',
                'recovery',
              ])
              const sample = parsed.getElementById('language')?.parentElement
              const image = sample?.querySelector('img')
              expect(parsed.querySelectorAll('main img')).toHaveLength(1)
              expect(image?.getAttribute('alt')).toBe(
                helpCopy[language].arabicSample.alt,
              )
              expect(image?.getAttribute('src')).toBe(
                `${base}public-preview/template-001-ar-900.webp`,
              )
              expect(image?.getAttribute('loading')).toBe('lazy')
              expect(image?.getAttribute('fetchpriority')).toBeNull()
              expect(image?.getAttribute('width')).toBe('900')
              expect(image?.getAttribute('height')).toBe('1273')
              expect(sample?.querySelector('figcaption')?.textContent).toBe(
                helpCopy[language].arabicSample.caption,
              )
              expect(
                sample
                  ?.querySelector('a[href$="ar/templates/"]')
                  ?.getAttribute('href'),
              ).toBe(`${base}ar/templates/`)
              expect(sample?.querySelector('a[href="#pdf"]')).not.toBeNull()
              const saving = parsed.getElementById('saving')?.parentElement
              expect(
                saving?.querySelector(
                  `a[href="${base}${language === 'en' ? '' : `${language}/`}privacy/"]`,
                ),
              ).not.toBeNull()
              const recovery = parsed.getElementById('recovery')?.parentElement
              for (const target of ['backup', 'restore'])
                expect(
                  recovery?.querySelector(`a[href="#${target}"]`),
                ).not.toBeNull()
            } else {
              expect(parsed.querySelector('.help-faq')).toBeNull()
              expect(parsed.querySelector('.help-sample')).toBeNull()
              const contact = parsed.getElementById('contact')?.parentElement
              expect(contact?.querySelector('bdi')?.textContent).toBe(
                'youssef bouhlal',
              )
              expect(contact?.querySelector('bdi')?.getAttribute('dir')).toBe(
                'ltr',
              )
              const email = contact?.querySelector('a')
              expect(email?.getAttribute('href')).toBe(
                page === 'contact'
                  ? 'mailto:contact@siravuno.com'
                  : `${base}${language === 'en' ? '' : `${language}/`}contact/`,
              )
              expect(email?.textContent).toBe(
                page === 'contact'
                  ? 'contact@siravuno.com'
                  : contactCopy[language].heading,
              )
              expect(email?.getAttribute('dir')).toBe(
                page === 'contact' ? 'ltr' : null,
              )
              for (const text of Object.values(productContactCopy[language]))
                expect(contact?.textContent).toContain(text)
              expect(parsed.querySelector('form')).toBeNull()
            }
            expect(storage).not.toHaveBeenCalled()
          } finally {
            storage.mockRestore()
          }
        })
      }
    }
  }
})
