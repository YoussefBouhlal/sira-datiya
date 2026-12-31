import {
  expect,
  test,
  type BrowserContext,
  type Download,
  type Locator,
  type Page,
} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PDFDocument } from 'pdf-lib'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import {
  createDocument,
  createEmptyCv,
  selectTemplateAppearance,
} from '../src/domain/cv/defaults'
import { createExampleCv } from '../src/domain/cv/example'
import { translate, type Language } from '../src/i18n/messages'
import {
  languageNames,
  overviewCopy,
  previewFilename,
  productContactCopy,
  publicLanguages,
  type PublicLanguage,
} from '../src/public/content'
import { galleryCopy, publicPagePaths } from '../src/public/template-content'
import { homepagePath } from '../src/public/paths'
import { helpCopy } from '../src/public/help-content'
import { privacyCopy } from '../src/public/privacy-content'
import { termsCopy } from '../src/public/terms-content'
import { contactCopy } from '../src/public/contact-content'

const storageKey = 'siravuno.cv.v1'
const measurementId = process.env.VITE_GA_MEASUREMENT_ID?.trim() || ''
const analyticsEnabled =
  process.env.PAGES_PUBLISH === 'true' && /^G-[A-Z0-9]+$/.test(measurementId)
const analyticsScriptURL = analyticsEnabled
  ? `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  : ''
const publicAnalyticsModule = 'script[type="module"][src*="/analytics-entry-"]'
const publicContentScripts = `script:not(#google-analytics):not(${publicAnalyticsModule})`

function expectedPublicPath(
  base: string,
  language: PublicLanguage,
  path: string,
) {
  return `${base}${language === 'en' ? '' : `${language}/`}${path}`
}

async function expectPublicSample(image: Locator) {
  await expect
    .poll(() =>
      image.evaluate(
        (element: HTMLImageElement) =>
          element.complete && element.naturalWidth > 0,
      ),
    )
    .toBe(true)
  const dimensions = await image.evaluate(async (element: HTMLImageElement) => {
    const source = element.currentSrc
    const response = await fetch(source)
    const bitmap = await createImageBitmap(await response.blob())
    const ratio = bitmap.height / bitmap.width
    bitmap.close()
    return { ratio, source }
  })
  const thumbnail = dimensions.source.includes('/builder-thumbnails/')
  expect(dimensions.ratio).toBeCloseTo(thumbnail ? 905 / 640 : 1273 / 900, 2)
  expect(dimensions.source).toMatch(
    thumbnail ? /-(640|1100)\.webp$/ : /-(480|900|1240)\.webp$/,
  )
  await expect(image).toHaveAttribute('width', thumbnail ? '640' : '900')
  await expect(image).toHaveAttribute('height', thumbnail ? '905' : '1273')
}

async function expectOverviewStructuredData(
  page: Page,
  base: string,
  language: PublicLanguage,
) {
  const hasSiteName = base === '/' && language === 'en'
  const schemaCount = hasSiteName ? 2 : 1
  await expect(page.locator(publicContentScripts)).toHaveCount(schemaCount + 1)
  await expect(page.locator(`${publicContentScripts}[src]`)).toHaveAttribute(
    'src',
    `${base}template-preview.js`,
  )
  const data = page.locator('head > script[type="application/ld+json"]')
  await expect(data).toHaveCount(schemaCount)
  expect(
    await data.evaluateAll((elements) =>
      elements.map((element) => element.getAttributeNames()),
    ),
  ).toEqual(hasSiteName ? [['type'], ['type']] : [['type']])
  const schemas = (await data.allTextContents()).map((value) =>
    JSON.parse(value),
  )
  expect(schemas[0]).toEqual({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `https://siravuno.com${base}#application`,
    name: 'Siravuno',
    description: overviewCopy[language].description,
    inLanguage: ['en', 'fr', 'ar'],
    url: `https://siravuno.com${base}builder/`,
  })
  if (hasSiteName)
    expect(schemas[1]).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Siravuno',
      url: 'https://siravuno.com/',
    })
}

async function stubAnalytics(context: BrowserContext) {
  await context.route('https://**/*', async (route) => {
    if (route.request().url() === analyticsScriptURL)
      await route.fulfill({ contentType: 'application/javascript', body: '' })
    else await route.abort('blockedbyclient')
  })
}

test.beforeEach(async ({ context }) => {
  await stubAnalytics(context)
})

async function expectAnalytics(page: Page, location: URL, enabled: boolean) {
  const script = page.locator('#google-analytics')
  await expect(script).toHaveCount(enabled ? 1 : 0)
  if (enabled) {
    await expect(script).toHaveAttribute('src', analyticsScriptURL)
    await expect(script).toHaveAttribute('referrerpolicy', 'no-referrer')
  }
  const commands = await page.evaluate(() => {
    const analyticsWindow = window as Window & {
      dataLayer?: ArrayLike<unknown>[]
    }
    return analyticsWindow.dataLayer?.map((entry) => Array.from(entry))
  })
  if (!enabled) {
    expect(commands).toBeUndefined()
    return
  }
  expect(commands).toEqual([
    ['js', expect.any(Date)],
    [
      'config',
      measurementId,
      {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: `${location.origin}${location.pathname}`,
        page_referrer: '',
        page_title: 'Siravuno',
      },
    ],
  ])
}

test('Builder analytics is deployment-only and queues a sanitized visit without contacting Google', async ({
  page,
  baseURL,
}) => {
  const location = new URL('builder/?email=private@example.com#secret', baseURL)
  await page.goto(location.href)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectAnalytics(page, location, analyticsEnabled)
})

for (const language of publicLanguages) {
  test(`public analytics coverage and sanitized page views (${language})`, async ({
    page,
    baseURL,
  }) => {
    for (const path of publicPagePaths) {
      const location = new URL(
        expectedPublicPath('./', language, path),
        baseURL,
      )
      location.search = '?email=private@example.com'
      location.hash = '#secret'
      const response = await page.goto(location.href)
      expect(response?.status()).toBe(200)
      const enabled = analyticsEnabled && path !== 'privacy/'
      await expect(page.locator(publicAnalyticsModule)).toHaveCount(
        enabled ? 1 : 0,
      )
      await expectAnalytics(page, location, enabled)
      if (path === 'privacy/')
        await expect(page.locator('script')).toHaveCount(0)
      if (path === 'templates/') {
        await page.locator('a[data-template-preview]').first().click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await expectAnalytics(page, location, enabled)
      }
    }
  })
}

test('404 documents do not initialize analytics', async ({ page, baseURL }) => {
  for (const [path, status] of [
    ['404.html', 200],
    ['not-a-page/', 404],
  ] as const) {
    const location = new URL(path, baseURL)
    const response = await page.goto(location.href)
    expect(response?.status()).toBe(status)
    await expect(page.locator(publicAnalyticsModule)).toHaveCount(0)
    await expectAnalytics(page, location, false)
  }
})

test('public crawler policy allows all crawlers and references the canonical sitemap', async ({
  request,
  baseURL,
}) => {
  const base = new URL(baseURL!).pathname
  const response = await request.get(new URL('robots.txt', baseURL).href)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toMatch(/^text\/plain\b/)
  expect(await response.text()).toBe(
    `User-agent: *\nAllow: /\n\nSitemap: https://siravuno.com${base}sitemap.xml\n`,
  )
  const sitemap = await request.get(new URL('sitemap.xml', baseURL).href)
  expect(sitemap.status()).toBe(200)
  const document = await sitemap.text()
  const expected = publicLanguages.flatMap((language) =>
    publicPagePaths.map(
      (path) =>
        `https://siravuno.com${expectedPublicPath(base, language, path)}`,
    ),
  )
  expect(
    Array.from(document.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]),
  ).toEqual(expected)
  expect(expected).toHaveLength(18)
  expect(document).not.toMatch(/templates\/(001|003|005)\//)
})

test('an old root template URL serves the Homepage without redirecting', async ({
  page,
  baseURL,
}) => {
  const url = new URL('?template=003', baseURL!).href
  expect((await page.goto(url))?.status()).toBe(200)
  await expect(page).toHaveURL(url)
  await expect(page.locator('#showcase [data-template-number]')).toHaveCount(8)
  await expect(
    page.locator(`script[type="module"]:not(${publicAnalyticsModule})`),
  ).toHaveCount(0)
})

test('custom 404 follows the public page language and preserves English recovery without scripts', async ({
  browser,
  request,
  baseURL,
}, testInfo) => {
  const base = new URL(baseURL!).pathname
  for (const path of [
    'missing/',
    ...publicPagePaths.map((path) => `en/${path}`),
    ...['', 'fr/', 'ar/'].flatMap((prefix) =>
      ['001', '003', '005'].flatMap((number) => [
        `${prefix}templates/${number}/`,
        `${prefix}templates/${number}`,
        `${prefix}templates/${number}/index.html`,
      ]),
    ),
    'ar/templates/999/',
    'fr/help/missing/',
  ]) {
    const response = await request.get(new URL(path, baseURL).href, {
      headers: { Accept: 'text/html' },
      maxRedirects: 0,
    })
    expect(response.status()).toBe(404)
    expect(await response.text()).toContain('404 - Page not found | Siravuno')
  }
  expect(
    (
      await request.head(new URL('missing/', baseURL).href, {
        headers: { Accept: 'text/html' },
      })
    ).status(),
  ).toBe(404)
  const missingAsset = await request.get(
    new URL('assets/missing.js', baseURL).href,
  )
  expect(missingAsset.status()).toBe(404)
  expect(await missingAsset.text()).not.toContain('Page not found | Siravuno')
  expect(
    await (await request.get(new URL('sitemap.xml', baseURL).href)).text(),
  ).not.toContain('404.html')
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({
      ...testInfo.project.use,
      baseURL,
      javaScriptEnabled,
    })
    try {
      await stubAnalytics(context)
      await context.addInitScript(() => {
        localStorage.setItem('siravuno.cv.v1', 'PRIVATE-404-SENTINEL')
        localStorage.setItem('siravuno.language.v1', 'ar')
        for (const method of [
          'getItem',
          'setItem',
          'removeItem',
          'clear',
        ] as const)
          Storage.prototype[method] = () => {
            throw new Error('Private storage accessed')
          }
      })
      const page = await context.newPage()
      const errors: string[] = []
      const remote: string[] = []
      const failedAssets: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('response', (response) => {
        if (
          ['stylesheet', 'font', 'image'].includes(
            response.request().resourceType(),
          ) &&
          response.status() >= 400
        )
          failedAssets.push(response.url())
      })
      page.on('request', (event) => {
        if (new URL(event.url()).origin !== new URL(baseURL!).origin)
          remote.push(event.url())
      })
      const cases = [
        { path: 'missing/fr/', language: 'en', heading: 'Page not found' },
        { path: 'es/help/missing/', language: 'en', heading: 'Page not found' },
        {
          path: 'en/privacy/deep/missing/',
          language: 'en',
          heading: 'Page not found',
        },
        {
          path: 'fr/help/missing/',
          language: 'fr',
          heading: 'Page introuvable',
        },
        {
          path: 'ar/templates/999/',
          language: 'ar',
          heading: 'الصفحة غير موجودة',
        },
      ] as const
      for (const missing of cases) {
        const url = new URL(missing.path, baseURL).href
        expect((await page.goto(url))?.status()).toBe(404)
        await expect(page).toHaveURL(url)
        const language = javaScriptEnabled ? missing.language : 'en'
        const heading = javaScriptEnabled ? missing.heading : 'Page not found'
        await expect(page).toHaveTitle(`404 - ${heading} | Siravuno`)
        await expect(page.locator('html')).toHaveAttribute('lang', language)
        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          language === 'ar' ? 'rtl' : 'ltr',
        )
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          `404 ${heading}`,
        )
        const recovery = page.locator('main > :not([hidden])')
        await expect(recovery).toHaveCount(1)
        await expect(recovery.locator('.builder-link')).toBeVisible()
        await expect(recovery.locator('.builder-link')).toHaveAttribute(
          'href',
          `${base}builder/`,
        )
        await expect(recovery.locator('.not-found-overview')).toHaveAttribute(
          'href',
          homepagePath(base, language),
        )
        await expect(page.locator('header.app-header .brand')).toHaveAttribute(
          'href',
          homepagePath(base, language),
        )
        await expect(
          page.locator('link[rel="canonical"], link[rel="alternate"]'),
        ).toHaveCount(0)
      }
      if (javaScriptEnabled) {
        await page.evaluate(() => document.fonts.ready)
        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({ width, height: 1000 })
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true)
          await testInfo.attach(`404-${width}`, {
            body: await page.screenshot({ fullPage: true }),
            contentType: 'image/png',
          })
        }
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
              .analyze()
          ).violations,
        ).toEqual([])
        await page.keyboard.press('Tab')
        await expect(page.locator('.skip-link')).toBeFocused()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Tab')
        await expect(
          page.locator('main > :not([hidden]) .builder-link'),
        ).toBeFocused()
        expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({
          'siravuno.cv.v1': 'PRIVATE-404-SENTINEL',
          'siravuno.language.v1': 'ar',
        })
      }
      expect(errors).toEqual([])
      expect(remote).toEqual([])
      expect(failedAssets).toEqual([])
      const recoveryLanguage = javaScriptEnabled ? 'ar' : 'en'
      await page.locator('main > :not([hidden]) .not-found-overview').click()
      await expect(page).toHaveURL(
        new URL(homepagePath(base, recoveryLanguage), baseURL).href,
      )
    } finally {
      await context.close()
    }
  }
})

test('custom 404 language picker translates the error without navigating', async ({
  page,
  baseURL,
}) => {
  const url = new URL('missing/deep/?test=404#recovery', baseURL).href
  expect((await page.goto(url))?.status()).toBe(404)
  const header = page.getByRole('banner')
  const picker = header.locator('.language-control')
  const trigger = picker.locator('summary')
  const languages = [
    ['fr', 'Français', 'Page introuvable', 'ltr'],
    ['ar', 'العربية', 'الصفحة غير موجودة', 'rtl'],
    ['en', 'English', 'Page not found', 'ltr'],
  ] as const
  for (const [language, label, heading, direction] of languages) {
    await trigger.click()
    await picker
      .getByRole('button', { name: label, exact: true })
      .press('Enter')
    await expect(page).toHaveURL(url)
    await expect(page).toHaveTitle(`404 - ${heading} | Siravuno`)
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    await expect(page.locator('html')).toHaveAttribute('dir', direction)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `404 ${heading}`,
    )
    await expect(trigger).toHaveText(new RegExp(label))
    await expect(picker).not.toHaveAttribute('open')
    await expect(trigger).toBeFocused()
  }
  await trigger.press('Enter')
  const french = picker.getByRole('button', { name: 'Français' })
  await french.press('Escape')
  await expect(picker).not.toHaveAttribute('open')
  await expect(trigger).toBeFocused()
})

test('public social metadata matches every static page and serves its fictional image', async ({
  browser,
  baseURL,
  request,
}, testInfo) => {
  const context = await browser.newContext({
    ...testInfo.project.use,
    baseURL,
    javaScriptEnabled: false,
  })
  try {
    const page = await context.newPage()
    for (const language of publicLanguages) {
      for (const path of publicPagePaths) {
        expect(
          (await page.goto(expectedPublicPath('./', language, path)))?.status(),
        ).toBe(200)
        const title = await page.title()
        const description = await page
          .locator('meta[name="description"]')
          .getAttribute('content')
        const canonical = await page
          .locator('link[rel="canonical"]')
          .getAttribute('href')
        await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
          'content',
          title,
        )
        await expect(
          page.locator('meta[name="twitter:title"]'),
        ).toHaveAttribute('content', title)
        await expect(
          page.locator('meta[property="og:description"]'),
        ).toHaveAttribute('content', description!)
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
          'content',
          canonical!,
        )
        const imageUrl = `https://siravuno.com${new URL(baseURL!).pathname}public-preview/${previewFilename(language)}`
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
          'content',
          imageUrl,
        )
        await expect(
          page.locator('meta[name="twitter:image"]'),
        ).toHaveAttribute('content', imageUrl)
        const response = await request.get(
          new URL(new URL(imageUrl).pathname, baseURL).href,
        )
        expect(response.status()).toBe(200)
        expect(response.headers()['content-type']).toContain('image/png')
        const image = await response.body()
        await expect(
          page.locator('meta[property="og:image:width"]'),
        ).toHaveAttribute('content', String(image.readUInt32BE(16)))
        await expect(
          page.locator('meta[property="og:image:height"]'),
        ).toHaveAttribute('content', String(image.readUInt32BE(20)))
        if (path === '') {
          await expectOverviewStructuredData(
            page,
            new URL(baseURL!).pathname,
            language,
          )
        } else {
          await expect(page.locator(publicContentScripts)).toHaveCount(
            path === 'templates/' ? 1 : 0,
          )
          if (path === 'templates/') {
            await expect(page.locator(publicContentScripts)).toHaveAttribute(
              'src',
              `${new URL(baseURL!).pathname}template-preview.js`,
            )
          }
        }
      }
    }
  } finally {
    await context.close()
  }
})

for (const language of publicLanguages) {
  const copy = overviewCopy[language]
  const featuredHeading = {
    en: 'Featured CV templates',
    fr: 'Modèles de CV à la une',
    ar: 'قوالب سيرة ذاتية مختارة',
  }[language]
  const contactLink = {
    en: 'Contact',
    fr: 'Contact',
    ar: 'التواصل',
  }[language]
  const faqHeading = {
    en: 'Frequently asked questions',
    fr: 'Questions fréquentes',
    ar: 'الأسئلة الشائعة',
  }[language]
  const pricingAnswer = {
    en: 'Creating a CV, using the included templates, and downloading a PDF are currently free. No account is required.',
    fr: 'La création d’un CV, l’utilisation des modèles proposés et le téléchargement en PDF sont actuellement gratuits. Aucun compte n’est nécessaire.',
    ar: 'إنشاء سيرة ذاتية واستخدام القوالب المتاحة وتنزيل ملف PDF كلها مجانية حاليًا. لا تحتاج إلى إنشاء حساب.',
  }[language]
  test(`public ${language} overview is readable without JavaScript and unknown routes remain 404`, async ({
    browser,
    baseURL,
    request,
  }, testInfo) => {
    const context = await browser.newContext({
      ...testInfo.project.use,
      baseURL,
      javaScriptEnabled: false,
    })
    try {
      const page = await context.newPage()
      const base = new URL(baseURL!).pathname
      const response = await page.goto(homepagePath(base, language))
      expect(response?.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const hero = page.locator('.home-hero')
      await expect(hero.locator('.home-lead')).toHaveText(copy.lead)
      const openFromHero = hero.locator('.home-primary')
      await expect(hero.getByRole('link')).toHaveCount(1)
      await expect(openFromHero).toHaveAttribute('href', `${base}builder/`)
      await expect(openFromHero).toHaveCSS(
        'background-color',
        'rgb(37, 62, 49)',
      )
      const contactPage = page.getByRole('contentinfo').getByRole('link', {
        name: contactLink,
        exact: true,
      })
      await expect(contactPage).toHaveAttribute(
        'href',
        expectedPublicPath(base, language, 'contact/'),
      )
      await expect(
        page.getByRole('heading', { name: featuredHeading, level: 2 }),
      ).toBeVisible()
      const showcase = page.locator('#showcase [data-template-number]')
      await expect(showcase).toHaveCount(8)
      const rowSizes = await showcase.evaluateAll((items) => {
        const rows = new Map<number, number>()
        for (const item of items) {
          const top = item.getBoundingClientRect().top
          rows.set(top, (rows.get(top) ?? 0) + 1)
        }
        return Array.from(rows.values())
      })
      expect(rowSizes).toEqual(
        testInfo.project.name === 'mobile' ? [2, 2, 2, 2] : [4, 4],
      )
      await expect(page.locator('#showcase > a')).toHaveAttribute(
        'href',
        expectedPublicPath(base, language, 'templates/'),
      )
      const faq = page.getByRole('region', { name: faqHeading })
      await expect(faq).toHaveAttribute('aria-labelledby', 'faq-heading')
      await expect(page.locator('#showcase + section h2')).toHaveText(
        faqHeading,
      )
      await expect(faq.getByRole('link')).toHaveCount(0)
      const questions = faq.locator('details')
      await expect(questions).toHaveCount(5)
      await expect(
        questions.first().getByText(pricingAnswer, { exact: true }),
      ).toBeVisible()
      await expect(faq.locator('details[open]')).toHaveCount(1)
      const pdfQuestion = questions.nth(1)
      await expect(pdfQuestion.locator('p')).toBeHidden()
      await pdfQuestion.locator('summary').press('Enter')
      await expect(pdfQuestion.locator('p')).toBeVisible()
      await expect(questions.first().locator('p')).toBeHidden()
      await expect(pdfQuestion.locator('summary')).toHaveCSS(
        'outline-style',
        'solid',
      )
      expect(
        await faq.evaluate(
          (section) => section.scrollWidth <= section.clientWidth,
        ),
      ).toBe(true)
      await expect(
        page
          .getByRole('contentinfo')
          .locator(
            `a[href="${expectedPublicPath(base, language, 'privacy/')}"]`,
          ),
      ).toBeVisible()
      const numbers = await showcase.evaluateAll((items) =>
        items.map((item) => item.getAttribute('data-template-number')),
      )
      expect(new Set(numbers).size).toBe(8)
      const header = page.getByRole('banner')
      const openBuilder = header.getByRole('link', { name: copy.builder })
      const languageTrigger = header.locator('summary')
      const languageOptions = header.getByRole('navigation')
      await expect(openBuilder).toHaveAttribute('href', `${base}builder/`)
      await expect(openBuilder).toHaveCSS('background-color', 'rgb(37, 62, 49)')
      await expect(header).toHaveCSS('position', 'sticky')
      await expect(languageOptions).toBeHidden()
      await languageTrigger.press('Enter')
      await expect(languageOptions).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', language)
      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        language === 'ar' ? 'rtl' : 'ltr',
      )
      await expectOverviewStructuredData(
        page,
        new URL(baseURL!).pathname,
        language,
      )
      const source = await response!.text()
      expect(source).not.toMatch(/siravuno\.cv|gtag|dataLayer/)
      const image = page.locator('.home-hero-art')
      await expect(image).toBeVisible()
      for (const path of [
        'images/home-hero.webp',
        `${language}/overview.css`,
        `${language}/dm-sans.woff2`,
        `${language}/dm-sans-500.woff2`,
        `${language}/dm-sans-600.woff2`,
        `${language}/newsreader.woff2`,
        `public-preview/${previewFilename(language)}`,
        'fonts/amiri/Amiri-Regular.ttf',
        'fonts/amiri/Amiri-Bold.ttf',
        'sitemap.xml',
      ]) {
        expect(
          (await request.get(new URL(path, baseURL).href)).status(),
          path,
        ).toBe(200)
      }
      const sitemap = await (
        await request.get(new URL('sitemap.xml', baseURL).href)
      ).text()
      expect((sitemap.match(/<loc>/g) || []).length).toBe(
        publicLanguages.length * publicPagePaths.length,
      )
      for (const alternative of publicLanguages) {
        const canonical = `https://siravuno.com${homepagePath(base, alternative)}`
        expect(sitemap).toContain(`<loc>${canonical}</loc>`)
        await expect(
          page.locator(`link[rel="alternate"][hreflang="${alternative}"]`),
        ).toHaveAttribute('href', canonical)
        await expect(
          languageOptions.getByRole('link', {
            name: languageNames[alternative],
            exact: true,
          }),
        ).toHaveAttribute('href', homepagePath(base, alternative))
      }
      await languageOptions
        .getByRole('link', { name: 'Français', exact: true })
        .click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
      await languageTrigger.press('Enter')
      await languageOptions
        .getByRole('link', { name: 'العربية', exact: true })
        .click()
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      expect(
        await showcase.evaluateAll((items) =>
          items.map((item) => item.getAttribute('data-template-number')),
        ),
      ).toEqual(numbers)
      for (const path of [
        'missing-public-route/',
        `${language}/missing-public-route/`,
      ]) {
        expect(
          (await request.get(new URL(path, baseURL).href)).status(),
          path,
        ).toBe(404)
      }
      const fallback = page.locator('[data-template-number="003"] a')
      await expect(fallback).toHaveAttribute(
        'href',
        `${base}builder/?template=003`,
      )
      await fallback.click()
      await expect(page).toHaveURL(
        new URL('builder/?template=003', baseURL).href,
      )
    } finally {
      await context.close()
    }
  })

  test(`public ${language} overview preview never touches private storage and renders accessibly`, async ({
    page,
    baseURL,
  }, testInfo) => {
    const saved = { version: 2, ...createDocument('classic', 'ar') }
    saved.cv.personal.fullName = 'Private fictional candidate'
    saved.cv.summary = 'PRIVATE-DRAFT-NOT-PUBLIC'
    await page.addInitScript(
      ({ key, value }) => {
        localStorage.setItem(key, value)
        localStorage.setItem('siravuno.language.v1', 'ar')
        const calls: string[] = []
        Object.assign(window, { publicStorageCalls: calls })
        for (const method of [
          'getItem',
          'setItem',
          'removeItem',
          'clear',
        ] as const) {
          const original = Storage.prototype[method]
          Object.defineProperty(Storage.prototype, method, {
            value: function (...parameters: string[]) {
              calls.push(`${method}:${parameters[0] || ''}`)
              return Reflect.apply(original, this, parameters)
            },
          })
        }
      },
      { key: storageKey, value: JSON.stringify(saved) },
    )
    const remoteRequests: string[] = []
    page.on('request', (request) => {
      if (
        request.url() !== analyticsScriptURL &&
        new URL(request.url()).origin !== new URL(baseURL!).origin
      )
        remoteRequests.push(request.url())
    })
    await page.clock.install()
    await page.goto(homepagePath(new URL(baseURL!).pathname, language))
    await page.clock.fastForward(1000)
    await page.evaluate(() => {
      window.dispatchEvent(new Event('pagehide'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.locator('[data-template-preview]').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button').click()
    await expect(page.getByRole('dialog')).not.toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(
      await page.evaluate(
        () =>
          (window as Window & { publicStorageCalls?: string[] })
            .publicStorageCalls,
      ),
    ).toEqual([])
    expect(await page.content()).not.toContain(saved.cv.summary)
    await expectOverviewStructuredData(
      page,
      new URL(baseURL!).pathname,
      language,
    )
    await expect(page).toHaveTitle(copy.title)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://siravuno.com${homepagePath(new URL(baseURL!).pathname, language)}`,
    )
    const image = page.locator('.home-hero-art')
    await expect(image).toBeVisible()
    await expect(image).toHaveJSProperty('naturalWidth', 864)
    await expect(image).toHaveJSProperty('naturalHeight', 1152)
    await page.evaluate(() => document.fonts.ready)
    expect(
      await page.evaluate(() => document.fonts.check('16px Amiri', 'العربية')),
    ).toBe(true)
    for (const [width, height] of [
      [1440, 900],
      [2560, 900],
      [390, 844],
      [320, 568],
    ] as const) {
      await page.setViewportSize({ width, height })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      const header = page.getByRole('banner')
      await expect(header.locator('summary')).toBeInViewport({ ratio: 1 })
      await expect(
        header.getByRole('link', { name: copy.builder }),
      ).toBeInViewport({ ratio: 1 })
      const heroAction = page.locator('.home-hero .home-primary')
      await expect(heroAction).toBeInViewport({ ratio: 1 })
      await expect(page.locator('#showcase-heading')).toBeInViewport()
      const imageBounds = (await image.boundingBox())!
      if (width <= 640) {
        const heading = page.getByRole('heading', { level: 1 })
        const headingBounds = (await heading.boundingBox())!
        expect(imageBounds.y + imageBounds.height).toBeLessThan(headingBounds.y)
        expect(imageBounds.x).toBe(0)
        expect(imageBounds.width).toBe(width)
      } else {
        if (width > 1440) {
          const frameBounds = (await page
            .locator('.home-hero .home-frame')
            .boundingBox())!
          const imageCenter = imageBounds.x + imageBounds.width / 2
          expect(imageCenter).toBeGreaterThan(frameBounds.x)
          expect(imageCenter).toBeLessThan(frameBounds.x + frameBounds.width)
        } else {
          expect(
            imageBounds.x + (language === 'ar' ? 0 : imageBounds.width),
          ).toBe(language === 'ar' ? 0 : width)
        }
        await expect(page.locator('#showcase img').first()).toBeInViewport()
      }
      await page.screenshot({
        path: testInfo.outputPath(`public-${language}-${width}.png`),
        fullPage: true,
      })
    }
    await page.getByRole('link', { name: copy.skip }).focus()
    await expect(page.getByRole('link', { name: copy.skip })).toBeInViewport()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
    await page.screenshot({
      path: testInfo.outputPath('public-overview.png'),
      fullPage: true,
    })
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([])
    expect(remoteRequests).toEqual([])
  })
}

for (const language of publicLanguages) {
  test(`public ${language} template and help routes work without JavaScript with matching metadata and assets`, async ({
    browser,
    baseURL,
    request,
  }, testInfo) => {
    const context = await browser.newContext({
      ...testInfo.project.use,
      baseURL,
      javaScriptEnabled: false,
    })
    try {
      const page = await context.newPage()
      const base = new URL(baseURL!).pathname
      const sitemap = await (
        await request.get(new URL('sitemap.xml', baseURL).href)
      ).text()
      for (const path of publicPagePaths.filter(Boolean)) {
        const response = await page.goto(
          expectedPublicPath('./', language, path),
        )
        expect(response?.status()).toBe(200)
        const canonical = `https://siravuno.com${expectedPublicPath(base, language, path)}`
        expect(sitemap).toContain(`<loc>${canonical}</loc>`)
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          canonical,
        )
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
          'content',
          canonical,
        )
        await expect(page.locator(publicContentScripts)).toHaveCount(
          path === 'templates/' ? 1 : 0,
        )
        await expect(page.locator('html')).toHaveAttribute('lang', language)
        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          language === 'ar' ? 'rtl' : 'ltr',
        )
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        const header = page.getByRole('banner')
        await expect(
          header.getByRole('link', { name: overviewCopy[language].builder }),
        ).toHaveAttribute('href', `${base}builder/`)
        for (const alternative of publicLanguages) {
          await expect(
            page.locator(`link[rel="alternate"][hreflang="${alternative}"]`),
          ).toHaveAttribute(
            'href',
            `https://siravuno.com${expectedPublicPath(base, alternative, path)}`,
          )
          await header.locator('summary').press('Enter')
          await header
            .getByRole('navigation')
            .getByRole('link', {
              name: languageNames[alternative],
              exact: true,
            })
            .click()
          await expect(page).toHaveURL(
            new URL(expectedPublicPath(base, alternative, path), baseURL).href,
          )
          await expect(page.locator('html')).toHaveAttribute(
            'lang',
            alternative,
          )
        }
        await page.goto(expectedPublicPath('./', language, path))
        if (path === 'templates/') {
          const cards = page.locator('main [data-template-number]')
          await expect(cards).toHaveCount(30)
          await expect(cards.last().locator('.template-card')).toHaveAttribute(
            'href',
            `${base}builder/?template=030`,
          )
          await expect(
            cards.locator('.catalog-actions a:not(.builder-link)'),
          ).toHaveCount(0)
        }
        if (path === 'help/') {
          await expect(page.locator('.template-breadcrumb')).toHaveCount(0)
          await expect(page.locator('.help-contents')).toHaveCount(0)
          await expect(page.locator('.help-faq details')).toHaveCount(6)
          await expect(page.locator('.help-faq details[open]')).toHaveCount(1)
          await expect(page.locator('#saving')).toBeVisible()
          await expect(page.locator('#backup')).toBeHidden()
          await page.locator('details:has(#language) summary').press('Enter')
        }
        for (const image of await page
          .locator(
            path === 'templates/'
              ? '.template-grid li:first-child img'
              : 'main img',
          )
          .all()) {
          await image.scrollIntoViewIfNeeded()
          await expect(image).toBeVisible()
          if (path !== 'templates/') await expectPublicSample(image)
          expect(
            (
              await request.get(
                new URL((await image.getAttribute('src'))!, baseURL).href,
              )
            ).status(),
          ).toBe(200)
        }
        if (
          path === 'help/' ||
          path === 'privacy/' ||
          path === 'terms/' ||
          path === 'contact/'
        ) {
          await expect(page.locator('.template-breadcrumb')).toHaveCount(0)
          await expect(page.locator('.help-contents')).toHaveCount(0)
          const copy =
            path === 'contact/'
              ? contactCopy[language]
              : path === 'terms/'
                ? termsCopy[language]
                : path === 'privacy/'
                  ? privacyCopy[language]
                  : helpCopy[language]
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            copy.heading,
          )
          for (const section of copy.sections) {
            if (path === 'help/') {
              const summary = page.locator(
                `details:has(#${section.id}) summary`,
              )
              await summary.press('Enter')
              await expect(summary).toHaveCSS('outline-style', 'solid')
              await expect(page.locator('.help-faq details[open]')).toHaveCount(
                1,
              )
              await expect(page.locator(`#${section.id}`)).toBeVisible()
              await page.locator(`#${section.id}`).scrollIntoViewIfNeeded()
            } else {
              await page.locator(`#${section.id}`).scrollIntoViewIfNeeded()
            }
            await expect(page.locator(`#${section.id}`)).toBeInViewport()
            for (const paragraph of section.paragraphs)
              await expect(page.locator('main')).toContainText(paragraph)
          }
          if (path === 'help/') {
            expect(copy.sections.map((section) => section.id)).toEqual([
              'saving',
              'backup',
              'restore',
              'pdf',
              'language',
              'recovery',
            ])
            const sample = page.locator('.help-sample')
            const image = sample.locator('img')
            await expect(image).toHaveAttribute(
              'alt',
              helpCopy[language].arabicSample.alt,
            )
            await expect(image).toHaveAttribute('loading', 'lazy')
            await expect(sample.locator('figcaption')).toHaveText(
              helpCopy[language].arabicSample.caption,
            )
            await expect(sample.locator('a')).toHaveAttribute(
              'href',
              `${base}ar/templates/`,
            )
            await expect(sample.locator('a')).toHaveAttribute('hreflang', 'ar')
            await expect(page.locator('#saving a')).toHaveAttribute(
              'href',
              expectedPublicPath(base, language, 'privacy/'),
            )
            for (const target of ['backup', 'restore', 'pdf'] as const)
              await expect(
                page.locator(`.help-faq a[href="#${target}"]`),
              ).toHaveAttribute('href', `#${target}`)
            for (const target of ['backup', 'restore'] as const) {
              if (target === 'restore')
                await page
                  .locator('details:has(#recovery) summary')
                  .press('Enter')
              await page.locator(`#recovery a[href="#${target}"]`).click()
              await expect(page.locator(`#${target}`)).toBeVisible()
              await expect(page.locator('.help-faq details[open]')).toHaveCount(
                1,
              )
            }
            await page.locator('details:has(#language) summary').press('Enter')
            await page.locator('#language a[href="#pdf"]').click()
            await expect(page.locator('#pdf')).toBeVisible()
            await expect(page.locator('.help-faq details[open]')).toHaveCount(1)
            await page.locator('details:has(#language) summary').press('Enter')
            expect(
              await page
                .locator('main')
                .evaluate((main) => main.scrollWidth <= main.clientWidth),
            ).toBe(true)
            await sample.locator('a').click()
            await expect(page).toHaveURL(new URL('ar/templates/', baseURL).href)
            await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
          } else {
            await expect(page.locator('.help-sample')).toHaveCount(0)
            const contact = page.getByRole('region', {
              name: productContactCopy[language].heading,
              exact: true,
            })
            await expect(contact.locator('bdi')).toHaveText('youssef bouhlal')
            await expect(
              contact.getByRole('link', {
                name:
                  path === 'contact/'
                    ? 'contact@siravuno.com'
                    : contactCopy[language].heading,
                exact: true,
              }),
            ).toHaveAttribute(
              'href',
              path === 'contact/'
                ? 'mailto:contact@siravuno.com'
                : expectedPublicPath(base, language, 'contact/'),
            )
            await expect(contact).toContainText(
              productContactCopy[language].warning,
            )
            await expect(page.locator('form')).toHaveCount(0)
            if (path === 'contact/') {
              expect(
                await page
                  .locator('main')
                  .evaluate((main) => main.scrollWidth <= main.clientWidth),
              ).toBe(true)
              await page.screenshot({
                path: testInfo.outputPath(`contact-${language}.png`),
                fullPage: true,
              })
            }
          }
        } else {
          await expect(page.locator('.export-section')).toHaveCount(0)
          await expect(page.getByRole('dialog')).not.toBeVisible()
        }
      }
      for (const path of [
        'templates/999/',
        'templates/003/missing/',
        'templates/missing/',
        'help/missing/',
        'privacy/missing/',
      ])
        expect(
          (
            await request.get(
              new URL(expectedPublicPath(base, language, path), baseURL).href,
            )
          ).status(),
        ).toBe(404)
    } finally {
      await context.close()
    }
  })

  test(`public ${language} template and help pages isolate storage and render accessibly on narrow screens`, async ({
    page,
    baseURL,
  }, testInfo) => {
    await page.addInitScript(() => {
      localStorage.setItem('siravuno.cv.v1', 'PRIVATE-TEMPLATE-PAGE-SENTINEL')
      const calls: string[] = []
      Object.assign(window, { publicStorageCalls: calls })
      for (const method of [
        'getItem',
        'setItem',
        'removeItem',
        'clear',
      ] as const) {
        const original = Storage.prototype[method]
        Storage.prototype[method] = function (...parameters: string[]) {
          calls.push(method)
          return Reflect.apply(original, this, parameters)
        }
      }
    })
    const remoteRequests: string[] = []
    page.on('request', (request) => {
      if (
        request.url() !== analyticsScriptURL &&
        new URL(request.url()).origin !== new URL(baseURL!).origin
      )
        remoteRequests.push(request.url())
    })
    await page.clock.install()
    for (const path of publicPagePaths.filter(Boolean)) {
      await page.goto(expectedPublicPath('./', language, path))
      await page.clock.fastForward(1000)
      await page.evaluate(() => {
        window.dispatchEvent(new Event('pagehide'))
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(
        await page.evaluate(
          () =>
            (window as Window & { publicStorageCalls?: string[] })
              .publicStorageCalls,
        ),
      ).toEqual([])
      expect(await page.content()).not.toContain(
        'PRIVATE-TEMPLATE-PAGE-SENTINEL',
      )
      await page.evaluate(() => document.fonts.ready)
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 })
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        await page.screenshot({
          path: testInfo.outputPath(
            `${language}-${path.replaceAll('/', '-')}-${width}.png`,
          ),
          fullPage: path !== 'templates/',
        })
      }
      await page
        .getByRole('link', { name: overviewCopy[language].skip })
        .focus()
      await expect(
        page.getByRole('link', { name: overviewCopy[language].skip }),
      ).toBeInViewport()
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze()
        ).violations,
      ).toEqual([])
    }
    expect(remoteRequests).toEqual([])
  })
}

for (const language of publicLanguages) {
  test(`public ${language} sample images select responsive assets without image layout shifts`, async ({
    browser,
    baseURL,
  }, testInfo) => {
    const context = await browser.newContext({
      ...testInfo.project.use,
      baseURL,
      javaScriptEnabled: false,
    })
    let releaseImages: () => void = () => {}
    try {
      const page = await context.newPage()
      const requested: string[] = []
      page.on('request', (request) => {
        if (request.resourceType() === 'image') requested.push(request.url())
      })
      for (const path of ['', 'templates/']) {
        const gate = new Promise<void>((resolve) => {
          releaseImages = resolve
        })
        await context.route(
          /\/(?:public-preview|builder-thumbnails)\/[^/]+\.webp$/,
          async (route) => {
            await gate
            await route.continue()
          },
        )
        requested.length = 0
        await page.goto(expectedPublicPath('./', language, path), {
          waitUntil: 'domcontentloaded',
        })
        await expect
          .poll(() =>
            page
              .locator('link[rel="stylesheet"]')
              .evaluate((element: HTMLLinkElement) => element.sheet !== null),
          )
          .toBe(true)
        await page.evaluate(async () => {
          document.body.getBoundingClientRect()
          await document.fonts.ready
        })
        const images = page.locator(
          'main img:is([src*="/public-preview/"], [src*="/builder-thumbnails/"])',
        )
        const before = await images.evaluateAll((elements) =>
          elements.map((element) => {
            const rect = element.getBoundingClientRect()
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
            }
          }),
        )
        expect(before.length).toBeGreaterThan(0)
        releaseImages()
        for (const image of await images.all()) {
          const visible = await image.evaluate((element) => {
            const rect = element.getBoundingClientRect()
            return rect.top < innerHeight && rect.bottom > 0
          })
          if (visible) await expectPublicSample(image)
        }
        const after = await images.evaluateAll((elements) =>
          elements.map((element) => {
            const rect = element.getBoundingClientRect()
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
            }
          }),
        )
        expect(after).toEqual(before)
        expect(requested.length).toBeGreaterThan(0)
        expect(requested.every((url) => url.endsWith('.webp'))).toBe(true)
        for (const image of await images.all()) {
          const thumbnail = (await image.getAttribute('src'))!.includes(
            '/builder-thumbnails/',
          )
          await expect(image).toHaveAttribute(
            'loading',
            thumbnail ? 'lazy' : 'eager',
          )
          expect(await image.getAttribute('fetchpriority')).toBe(
            thumbnail ? null : 'high',
          )
          await image.scrollIntoViewIfNeeded()
          await expectPublicSample(image)
          const delivery = await image.evaluate(
            async (element: HTMLImageElement) => {
              const response = await fetch(element.currentSrc)
              const bitmap = await createImageBitmap(await response.blob())
              const result = {
                width: bitmap.width,
                height: bitmap.height,
                displayed: element.clientWidth,
                dpr: devicePixelRatio,
              }
              bitmap.close()
              return result
            },
          )
          expect(thumbnail ? [640, 1100] : [480, 900, 1240]).toContain(
            delivery.width,
          )
          expect(delivery.height).toBe(
            thumbnail
              ? delivery.width === 640
                ? 905
                : 1556
              : Math.round((delivery.width * 1273) / 900),
          )
          expect(delivery.width).toBeGreaterThanOrEqual(
            Math.min(
              thumbnail ? 1100 : 1240,
              Math.floor(delivery.displayed * delivery.dpr),
            ),
          )
        }
        await context.unrouteAll({ behavior: 'wait' })
      }
    } finally {
      releaseImages()
      await context.close()
    }
  })

  test(`public ${language} navigation preserves pending edits, appearance and Arabic language through history and reload`, async ({
    baseURL,
    page,
  }) => {
    const galleryLink = {
      en: 'View all templates',
      fr: 'Voir tous les modèles',
      ar: 'عرض جميع القوالب',
    }[language]
    const supportLinks = {
      en: { help: 'Help', privacy: 'Privacy' },
      fr: { help: 'Aide', privacy: 'Confidentialité' },
      ar: { help: 'المساعدة', privacy: 'الخصوصية' },
    }[language]
    const document = createDocument('classic', 'ar')
    document.cv.personal.fullName = 'Fictional saved candidate'
    document.appearance.colors = { headings: '#215b45' }
    await page.addInitScript(
      ({ key, value }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      },
      { key: storageKey, value: JSON.stringify({ version: 2, ...document }) },
    )
    await page.goto('./builder/')
    const fullName = page.getByLabel(translate('ar', 'Full name'), {
      exact: true,
    })
    await expect(fullName).toHaveValue(document.cv.personal.fullName)
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    await fullName.fill('Latest private edit before autosave')
    await page
      .getByRole('link', { name: translate('ar', 'Siravuno home') })
      .click()
    await expect(page).toHaveURL(new URL('./', baseURL).href)
    if (language !== 'en') {
      const header = page.getByRole('banner')
      await header.locator('summary').click()
      await header
        .getByRole('navigation')
        .getByRole('link', { name: languageNames[language], exact: true })
        .click()
    }
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    const expected = {
      version: 2,
      ...document,
      cv: {
        ...document.cv,
        personal: {
          ...document.cv.personal,
          fullName: 'Latest private edit before autosave',
        },
      },
    }
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
    if (language !== 'en') await page.goBack()
    await page.goBack()
    await expect(fullName).toHaveValue('Latest private edit before autosave')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await page.goForward()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    if (language !== 'en') await page.goForward()
    await page
      .locator('#showcase')
      .getByRole('link', { name: galleryLink, exact: true })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      galleryCopy[language].heading,
    )
    await expect(
      page.locator('.catalog-actions a:not(.builder-link)'),
    ).toHaveCount(0)
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
    const footer = page.getByRole('contentinfo')
    await footer
      .getByRole('link', { name: supportLinks.help, exact: true })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      helpCopy[language].heading,
    )
    await footer
      .getByRole('link', { name: supportLinks.privacy, exact: true })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      privacyCopy[language].heading,
    )
    await footer
      .getByRole('link', {
        name: translate(language, 'Terms of Service'),
        exact: true,
      })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      termsCopy[language].heading,
    )
    await expect(page.locator('#draft')).toHaveCount(0)
    await expect(page.locator('#effective-date')).toBeVisible()
    await page.reload()
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
    await page
      .getByRole('link', { name: overviewCopy[language].builder })
      .first()
      .click()
    await page.reload()
    await expect(fullName).toHaveValue('Latest private edit before autosave')
    const cvStorage = page.getByRole('button', {
      name: translate('ar', 'CV storage'),
    })
    if (!(await cvStorage.isVisible())) return
    await fullName.fill('Latest edit before privacy disclosure')
    await cvStorage.click()
    await page
      .getByRole('dialog')
      .getByRole('link', {
        name: translate('ar', 'Privacy and analytics'),
        exact: true,
      })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      privacyCopy.ar.heading,
    )
    await page
      .getByRole('link', { name: overviewCopy.ar.builder })
      .first()
      .click()
    await expect(fullName).toHaveValue('Latest edit before privacy disclosure')
    expected.cv.personal.fullName = 'Latest edit before privacy disclosure'
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
    await fullName.fill('Latest edit before terms page')
    await cvStorage.click()
    await page
      .getByRole('dialog')
      .getByRole('link', {
        name: translate('ar', 'Terms of Service'),
        exact: true,
      })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      termsCopy.ar.heading,
    )
    await page
      .getByRole('link', { name: overviewCopy.ar.builder })
      .first()
      .click()
    await expect(fullName).toHaveValue('Latest edit before terms page')
    expected.cv.personal.fullName = 'Latest edit before terms page'
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
  })
}

for (const language of publicLanguages) {
  for (const surface of ['homepage', 'gallery'] as const) {
    test(`public ${language} ${surface} template preview popup preserves the header without applying a template`, async ({
      page,
    }) => {
      await page.goto(
        expectedPublicPath(
          './',
          language,
          surface === 'homepage' ? '' : 'templates/',
        ),
      )
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        surface === 'homepage'
          ? {
              en: 'Free CV builder',
              fr: 'Créateur de CV gratuit',
              ar: 'منشئ سيرة ذاتية مجاني',
            }[language]
          : galleryCopy[language].heading,
      )
      await expect(
        page.locator('.template-breadcrumb, .export-section, .template-grid p'),
      ).toHaveCount(0)
      const cards = page.locator('[data-template-preview]')
      await expect(cards).toHaveCount(surface === 'homepage' ? 8 : 30)
      const columns = await page
        .locator('.showcase-grid')
        .evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(' ').length,
        )
      expect(columns).toBe((page.viewportSize()?.width ?? 1440) <= 880 ? 2 : 4)
      const gridBounds = await page.locator('.showcase-grid').boundingBox()
      expect(gridBounds?.x).toBeCloseTo(
        ((page.viewportSize()?.width ?? 1440) - gridBounds!.width) / 2,
        0,
      )
      const before = await page.evaluate(() =>
        localStorage.getItem('siravuno.cv.v1'),
      )
      const card = page.locator('[data-template-number="003"] .template-card')
      await card.focus()
      await card.press('Enter')
      const dialog = page.getByRole('dialog', {
        name: galleryCopy[language].templates['003'].name,
        exact: true,
      })
      await expect(dialog).toBeVisible()
      const bounds = await dialog.boundingBox()
      const header = await page.locator('.app-header').boundingBox()
      expect(bounds!.x).toBeGreaterThan(0)
      expect(bounds!.y).toBeGreaterThan(header!.y + header!.height)
      expect(bounds!.width).toBeLessThan(page.viewportSize()!.width)
      expect(bounds!.y + bounds!.height).toBeLessThan(
        page.viewportSize()!.height,
      )
      expect(
        await dialog.evaluate(
          (element) => getComputedStyle(element, '::backdrop').top,
        ),
      ).toBe(`${header!.height}px`)
      await expect(dialog.locator('#template-preview-title')).toBeHidden()
      await expect(dialog.locator('.template-preview-toolbar')).toHaveCount(0)
      const action = dialog.locator('[data-template-use]')
      await expect(action).toBeInViewport({ ratio: 1 })
      const stage = dialog.locator('.template-preview-stage')
      const stageBounds = await stage.boundingBox()
      const actionBounds = await action.boundingBox()
      expect(actionBounds!.y).toBeGreaterThanOrEqual(
        stageBounds!.y + stageBounds!.height,
      )
      const close = dialog.getByRole('button', {
        name: galleryCopy[language].closePreview,
      })
      await expect(close).toBeFocused()
      await expect(
        dialog.getByRole('link', {
          name: galleryCopy[language].useTemplate,
          exact: true,
        }),
      ).toHaveAttribute('href', /builder\/\?template=003$/)
      await expect
        .poll(() =>
          dialog
            .locator('img')
            .evaluate(
              (element: HTMLImageElement) =>
                element.complete && element.naturalWidth > 0,
            ),
        )
        .toBe(true)
      const closeBounds = await close.boundingBox()
      expect(closeBounds!.y).toBeLessThan(stageBounds!.y + stageBounds!.height)
      expect(closeBounds!.x + closeBounds!.width).toBeLessThan(
        bounds!.x + bounds!.width,
      )
      await stage.evaluate((element) => {
        element.scrollTop = element.scrollHeight
      })
      await expect(action).toBeInViewport({ ratio: 1 })
      await expect(close).toBeInViewport({ ratio: 1 })
      expect(await action.boundingBox()).toEqual(actionBounds)
      expect(await close.boundingBox()).toEqual(closeBounds)
      await stage.evaluate((element) => {
        element.scrollTop = 0
      })
      expect(
        await page.evaluate(() => localStorage.getItem('siravuno.cv.v1')),
      ).toBe(before)
      expect(
        (await new AxeBuilder({ page }).include('.template-preview').analyze())
          .violations,
      ).toEqual([])
      await close.press('Tab')
      await expect(dialog.locator('.template-preview-stage')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dialog.getByRole('link')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(close).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(dialog.getByRole('link')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).not.toBeVisible()
      await expect(card).toBeFocused()
      await expect
        .poll(() => page.evaluate(() => document.body.style.overflow))
        .toBe('')
      const lastNumber = surface === 'homepage' ? '028' : '030'
      await page
        .locator(`[data-template-number="${lastNumber}"] .template-card`)
        .click()
      const reopened = page.getByRole('dialog')
      await expect(reopened).toHaveAccessibleName(
        `${galleryCopy[language].templateLabel} ${lastNumber}`,
      )
      await expect(reopened.locator('[data-template-use]')).toHaveAttribute(
        'href',
        new RegExp(`template=${lastNumber}$`),
      )
      await reopened
        .getByRole('button', { name: galleryCopy[language].closePreview })
        .click()
      await expect(reopened).not.toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.body.style.overflow))
        .toBe('')
      await page.locator('[data-template-number="003"] .template-card').click()
      await page.mouse.click(8, header!.height + 8)
      await expect(dialog).not.toBeVisible()
      await expect(card).toBeFocused()
    })
  }

  test(`public ${language} direct template entry keeps Arabic content through history and reload`, async ({
    page,
  }) => {
    const document = createDocument('classic', 'ar')
    document.cv = createExampleCv('ar')
    document.appearance.colors = { headings: '#215b45' }
    document.appearance.pageSize = 'LETTER'
    document.appearance.fontSize = 12
    await page.addInitScript(
      ({ key, value }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      },
      { key: storageKey, value: JSON.stringify({ version: 2, ...document }) },
    )
    await page.goto(expectedPublicPath('./', language, 'templates/'))
    await page
      .locator('[data-template-number="003"]')
      .locator('.template-card')
      .click()
    await page
      .getByRole('dialog')
      .getByRole('link', {
        name: galleryCopy[language].useTemplate,
        exact: true,
      })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      translate('ar', 'Personal details'),
    )
    await expect(
      page.getByLabel(translate('ar', 'Full name'), { exact: true }),
    ).toHaveValue(document.cv.personal.fullName)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page).not.toHaveURL(/template=/)
    const expected = {
      version: 2,
      ...document,
      appearance: selectTemplateAppearance(document.appearance, 'sidebar'),
    }
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key)!),
          storageKey,
        ),
      )
      .toEqual(expected)
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      galleryCopy[language].heading,
    )
    await page.goForward()
    await expect(
      page.getByLabel(translate('ar', 'Full name'), { exact: true }),
    ).toHaveValue(document.cv.personal.fullName)
    await page.reload()
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        storageKey,
      ),
    ).toEqual(expected)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      translate('ar', 'Personal details'),
    )
  })
}

test('public direct template entry waits for language and skips template selection for a fresh visitor', async ({
  page,
}) => {
  await page.goto('./ar/templates/')
  await page.locator('[data-template-number="005"] .template-card').click()
  await page.locator('[data-template-use]').click()
  await expect(
    page.getByRole('button', { name: 'Français', exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL(/template=005/)
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBeNull()
  await page.reload()
  await page.getByRole('button', { name: 'Français', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    translate('fr', 'Personal details'),
  )
  await expect(
    page.getByLabel(translate('fr', 'Full name'), { exact: true }),
  ).toHaveValue('')
  await expect(page).not.toHaveURL(/template=/)
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      storageKey,
    ),
  ).toEqual({ version: 2, ...createDocument('prime-ats', 'fr') })
})

for (const failure of ['unreadable', 'quota'] as const) {
  test(`public direct template entry preserves saved data when storage is ${failure}`, async ({
    page,
  }) => {
    const document = createDocument('modern', 'en')
    document.cv.personal.fullName = 'Fictional saved person'
    const saved =
      failure === 'unreadable'
        ? '{"version":99}'
        : JSON.stringify({ version: 2, ...document })
    await page.addInitScript(
      ({ key, value, failure }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
        if (failure === 'quota') {
          const original = Storage.prototype.setItem
          Storage.prototype.setItem = function (key, value) {
            if (key === 'siravuno.cv.v1')
              throw new DOMException('Quota exceeded', 'QuotaExceededError')
            return original.call(this, key, value)
          }
        }
      },
      { key: storageKey, value: saved, failure },
    )
    await page.goto('./templates/')
    await page.locator('[data-template-number="001"] .template-card').click()
    await page.locator('[data-template-use]').click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
      failure === 'quota' ? document.cv.personal.fullName : '',
    )
    await expect(page).not.toHaveURL(/template=/)
    expect(
      await page.evaluate((key) => localStorage.getItem(key), storageKey),
    ).toBe(saved)
    await page.getByLabel('Full name', { exact: true }).fill('Still editable')
    await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
      'Still editable',
    )
  })
}

test('public direct template entry rejects invalid numbers without changing a saved CV', async ({
  page,
}) => {
  const document = createDocument('classic', 'en')
  document.cv.personal.fullName = 'Fictional unchanged person'
  const saved = { version: 2, ...document }
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value)
    },
    { key: storageKey, value: JSON.stringify(saved) },
  )
  await page.goto('./builder/?template=999&keep=1#editor')
  await expect(
    page.getByText(
      'Template unavailable. Choose another template in the builder.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(page).toHaveURL(/\?keep=1#editor$/)
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    document.cv.personal.fullName,
  )
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      storageKey,
    ),
  ).toEqual(saved)
})

for (const failure of ['unreadable', 'quota'] as const) {
  test(`public navigation stays in the editor when storage is ${failure}`, async ({
    page,
  }) => {
    const document = createDocument('classic', 'en')
    document.cv.personal.fullName = 'Keep this fictional draft'
    await page.addInitScript(
      ({ key, value, failure }) => {
        localStorage.setItem(key, value)
        if (failure === 'quota') {
          const original = Storage.prototype.setItem
          Storage.prototype.setItem = function (key, value) {
            if (key === 'siravuno.cv.v1')
              throw new DOMException('Quota exceeded', 'QuotaExceededError')
            return original.call(this, key, value)
          }
        }
      },
      {
        key: storageKey,
        value:
          failure === 'unreadable'
            ? '{"version":99}'
            : JSON.stringify({ version: 2, ...document }),
        failure,
      },
    )
    await page.goto('./builder/')
    const before = page.url()
    await page.getByRole('link', { name: 'Siravuno home' }).click()
    await expect(page).toHaveURL(before)
    await expect(page.getByRole('alert')).toContainText(/backup/i)
    const cvStorage = page.getByRole('button', { name: 'CV storage' })
    if (await cvStorage.isVisible()) {
      await cvStorage.click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('link', { name: 'Privacy and analytics' }).click()
      await expect(page).toHaveURL(before)
      await dialog
        .getByRole('link', { name: 'Terms of Service', exact: true })
        .click()
      await expect(page).toHaveURL(before)
      await dialog.getByRole('button', { name: 'Close dialog' }).click()
      await expect(page.getByRole('alert')).toContainText(/backup/i)
    }
    if (failure === 'unreadable')
      expect(
        await page.evaluate((key) => localStorage.getItem(key), storageKey),
      ).toBe('{"version":99}')
    else
      await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
        document.cv.personal.fullName,
      )
  })
}

for (const language of publicLanguages) {
  test(`a fresh public ${language} visitor still chooses a document language in the builder`, async ({
    page,
    baseURL,
  }) => {
    await page.goto(homepagePath(new URL(baseURL!).pathname, language))
    expect(
      await page.evaluate(() => localStorage.getItem('siravuno.language.v1')),
    ).toBeNull()
    await page
      .getByRole('link', { name: overviewCopy[language].builder })
      .first()
      .click()
    await expect(
      page.getByRole('heading', { name: 'Choose your language' }),
    ).toBeVisible()
    expect(
      await page.evaluate((key) => localStorage.getItem(key), storageKey),
    ).toBeNull()
  })
}

for (const language of publicLanguages) {
  test(`fresh ${language} entry explains the product and browses templates without saving a language`, async ({
    page,
    baseURL,
  }) => {
    await page.addInitScript((preferredLanguage) => {
      Object.defineProperty(navigator, 'languages', {
        get: () => [preferredLanguage],
      })
    }, language)
    await page.goto('./builder/')
    const introduction = page.locator('.language-introduction')
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: translate(language, 'Siravuno CV Builder'),
      }),
    ).toBeVisible()
    await expect(introduction).toContainText(
      translate(
        language,
        'Create a CV in English, French, or Arabic. Choose a template and download a PDF. No account required.',
      ),
    )
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: translate(language, 'Choose your language'),
      }),
    ).toBeFocused()
    const gallery = page.getByRole('link', {
      name: translate(language, 'Browse templates'),
    })
    await expect(gallery).toHaveAttribute(
      'href',
      expectedPublicPath(new URL(baseURL!).pathname, language, 'templates/'),
    )
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 844 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      await expect(introduction).toBeInViewport()
      await expect(gallery).toBeInViewport()
      for (const label of ['English', 'Français', 'العربية']) {
        await expect(
          page.getByRole('button', { name: label, exact: true }),
        ).toBeInViewport()
      }
      await page.screenshot({
        path: test.info().outputPath(`language-entry-${language}-${width}.png`),
        fullPage: true,
      })
    }
    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(accessibility.violations).toEqual([])
    await gallery.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(
      new URL(expectedPublicPath('./', language, 'templates/'), baseURL!).href,
    )
    expect(
      await page.evaluate(() => [
        localStorage.getItem('siravuno.cv.v1'),
        localStorage.getItem('siravuno.language.v1'),
      ]),
    ).toEqual([null, null])
    await page
      .getByRole('link', { name: overviewCopy[language].builder })
      .first()
      .click()
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: translate(language, 'Choose your language'),
      }),
    ).toBeFocused()
    expect(
      await page.evaluate(() => [
        localStorage.getItem('siravuno.cv.v1'),
        localStorage.getItem('siravuno.language.v1'),
      ]),
    ).toEqual([null, null])
  })
}

for (const choice of [
  {
    label: 'English',
    language: 'en',
    heading: 'Choose a template',
    direction: 'ltr',
  },
  {
    label: 'Français',
    language: 'fr',
    heading: 'Choisir un modèle',
    direction: 'ltr',
  },
  {
    label: 'العربية',
    language: 'ar',
    heading: 'اختر قالبًا',
    direction: 'rtl',
  },
]) {
  test(`first visit chooses ${choice.label} before templates and remembers it`, async ({
    page,
  }) => {
    await page.goto('./builder/')
    const entry = page.getByRole('region', { name: 'Choose your language' })
    await expect(
      page.getByRole('heading', { name: 'Choose your language' }),
    ).toBeFocused()
    await expect(entry.getByRole('button')).toHaveCount(3)
    await expect(page.locator('.template-start')).toHaveCount(0)
    await page.reload()
    await expect(entry).toBeVisible()
    for (const width of [1440, 800, 390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      for (const label of ['English', 'Français', 'العربية']) {
        await expect(
          entry.getByRole('button', { name: label, exact: true }),
        ).toBeInViewport()
      }
      if (width === 1440 || width === 320)
        await page.screenshot({
          path: test.info().outputPath(`language-choice-${width}.png`),
          fullPage: true,
        })
    }
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(results.violations).toEqual([])
    await entry.getByRole('button', { name: choice.label, exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('heading', { name: choice.heading }),
    ).toBeFocused()
    await expect(builderLanguageTrigger(page)).toContainText(choice.label)
    await expect(page.locator('html')).toHaveAttribute('dir', choice.direction)
    await page.reload()
    await expect(
      page.getByRole('heading', { name: choice.heading }),
    ).toBeVisible()
    await expect(page.locator('.language-choices')).toHaveCount(0)
  })
}

test('document language detects, switches, restores and resets without translating content', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', {
      get: () => ['de-DE', 'fr-CA', 'en'],
    })
  })
  await page.goto('./builder/')
  await page.getByRole('button', { name: 'Français', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Choisir un modèle' }),
  ).toBeVisible()
  const languageTrigger = builderLanguageTrigger(page)
  await expect(languageTrigger).toContainText('Français')
  await expectThumbnailInk(
    page
      .getByRole('button', { name: 'Examiner 002', exact: true })
      .locator('img'),
  )
  await page
    .getByRole('button', { name: 'Utiliser ce modèle', exact: true })
    .click()
  await page.getByLabel('Nom complet', { exact: true }).fill('ليلى Example')
  await page
    .getByLabel('Titre professionnel', { exact: true })
    .fill('Product Designer')
  await selectBuilderLanguage(page, 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByLabel('الاسم الكامل', { exact: true })).toHaveValue(
    'ليلى Example',
  )
  await expect(page.getByLabel('المسمى المهني', { exact: true })).toHaveValue(
    'Product Designer',
  )
  await page.reload()
  await expect(languageTrigger).toContainText('العربية')
  await expect(page.getByLabel('الاسم الكامل', { exact: true })).toHaveValue(
    'ليلى Example',
  )

  for (const width of [320, 390, 800, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const preview = page.getByRole('button', { name: 'معاينة', exact: true })
    if (width < 700) await preview.click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    for (const control of [
      languageTrigger,
      page.getByLabel('إجراءات المستند'),
    ]) {
      await expect(control).toBeVisible()
      const bounds = await control.boundingBox()
      if (!bounds)
        throw new Error(`Both controls must be visible at ${width}px`)
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
    }
    await languageTrigger.press('Enter')
    const options = page
      .getByRole('banner')
      .getByRole('group', { name: 'اللغة' })
    await expect(options).toBeInViewport({ ratio: 1 })
    const activeOption = options.getByRole('button', {
      name: 'العربية',
      exact: true,
    })
    await expect(activeOption).toHaveAttribute('aria-current', 'true')
    await activeOption.press('Escape')
    await expect(options).toBeHidden()
    await expect(languageTrigger).toBeFocused()
  }

  await page.getByLabel('إجراءات المستند').click()
  const backupEvent = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'تنزيل نسخة احتياطية', exact: true })
    .click()
  const bytes = await downloadBytes(await backupEvent)
  const backup = JSON.parse(bytes.toString())
  expect(backup.appearance.language).toBe('ar')
  expect(backup.cv.personal.fullName).toBe('ليلى Example')
  await selectBuilderLanguage(page, 'fr')
  await page.getByLabel('Fichier de sauvegarde du CV').setInputFiles({
    name: 'arabic-backup.json',
    mimeType: 'application/json',
    buffer: bytes,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restaurer une sauvegarde', exact: true })
    .click()
  await expect(languageTrigger).toContainText('العربية')
  await expect(page.getByLabel('الاسم الكامل', { exact: true })).toHaveValue(
    'ليلى Example',
  )
  await page.getByLabel('إجراءات المستند').click()
  await page.getByRole('button', { name: 'البدء من جديد', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'البدء من جديد', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'اختر قالبًا' })).toBeVisible()
  await expect(languageTrigger).toContainText('العربية')
})

test('Arabic templates render local fonts and download selectable mixed-script PDFs', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(180_000)
  const document = createDocument('modern', 'ar')
  document.cv = createExampleCv('ar')
  document.cv.projects = [
    {
      id: 'mixed-project',
      name: 'Figma Toolkit',
      url: 'toolkit.example',
      description: 'أدوات تصميم سهلة الاستخدام',
    },
  ]
  const externalRequests: string[] = []
  page.on('request', (request) => {
    if (
      /^https?:/.test(request.url()) &&
      request.url() !== analyticsScriptURL &&
      new URL(request.url()).hostname !== '127.0.0.1'
    )
      externalRequests.push(request.url())
  })
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: storageKey, value: JSON.stringify({ version: 2, ...document }) },
  )
  await page.goto('./builder/')
  const canvas = page.getByRole('img', {
    name: /معاينة السيرة الذاتية، الصفحة/,
  })
  for (const name of [
    '001',
    '002',
    '003',
    '004',
    '005',
    '006',
    '007',
    '008',
    '009',
    '010',
    '011',
    '012',
    '013',
    '014',
    '015',
    '016',
    '017',
    '018',
    '019',
    '020',
    '021',
    '022',
    '023',
    '024',
    '025',
    '026',
    '027',
    '028',
    '029',
    '030',
  ]) {
    const switcher = page.getByRole('group', { name: 'عرض مساحة العمل' })
    if (await switcher.isVisible())
      await switcher.getByRole('button', { name: 'تحرير', exact: true }).click()
    await page.getByRole('button', { name: /القالب والتنسيق/ }).click()
    await page
      .getByRole('button', { name: 'تصفح القوالب', exact: true })
      .click()
    const gallery = page.getByRole('dialog')
    await gallery
      .getByRole('button', { name: `معاينة ${name}`, exact: true })
      .click()
    await expectThumbnailInk(
      gallery
        .getByRole('button', { name: `معاينة ${name}`, exact: true })
        .locator('img'),
    )
    await gallery
      .getByRole('button', { name: 'استخدام القالب', exact: true })
      .click()
    if (await switcher.isVisible())
      await switcher
        .getByRole('button', { name: 'معاينة', exact: true })
        .click()
    await expect(
      page.getByRole('button', { name: 'تنزيل PDF', exact: true }),
    ).toBeEnabled({ timeout: 30_000 })
    await expectThumbnailInk(canvas)
    const downloadEvent = page.waitForEvent('download')
    await page.getByRole('button', { name: 'تنزيل PDF', exact: true }).click()
    const task = getDocument({
      data: new Uint8Array(await downloadBytes(await downloadEvent)),
      useSystemFonts: true,
    })
    const pdf = await task.promise
    try {
      const text = (
        await Promise.all(
          Array.from({ length: pdf.numPages }, async (_, index) => {
            const pdfPage = await pdf.getPage(index + 1)
            return (await pdfPage.getTextContent()).items
              .filter((item) => 'str' in item)
              .map((item) => item.str)
              .join(' ')
          }),
        )
      ).join(' ')
      expect(text).toContain('ليلى')
      expect(text).toContain('layla@example.com')
      expect(text).toContain('Figma Toolkit')
      expect(text).not.toContain('Present')
      expect(text).not.toContain('\uFFFD')
      if (name === '006') {
        const first = await pdf.getPage(1)
        const items = (await first.getTextContent()).items.filter(
          (item) => 'str' in item,
        )
        const title = items.find((item) => item.str === 'Figma Toolkit')!
        expect(title).toBeDefined()
        const overlap = await canvas.evaluate(
          async (element, info) => {
            const target = element as HTMLCanvasElement
            const scale = target.width / info.width
            const size = info.size * scale
            await window.document.fonts.load(`700 ${size}px Amiri`)
            const reference = window.document.createElement('canvas')
            reference.width = target.width
            reference.height = target.height
            const context = reference.getContext('2d')!
            context.fillStyle = 'white'
            context.fillRect(0, 0, reference.width, reference.height)
            context.fillStyle = 'black'
            context.font = `700 ${size}px Amiri`
            context.textAlign = 'left'
            context.direction = 'ltr'
            const left = info.x * scale
            const baseline = (info.height - info.y) * scale
            context.fillText('Figma Toolkit', left, baseline)
            const width = Math.ceil(info.textWidth * scale + 6)
            const top = Math.floor(baseline - size * 1.2)
            const height = Math.ceil(size * 1.7)
            const actual = target
              .getContext('2d')!
              .getImageData(Math.floor(left - 3), top, width, height).data
            const expected = context.getImageData(
              Math.floor(left - 3),
              top,
              width,
              height,
            ).data
            let best = 0
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                let intersection = 0
                let union = 0
                for (let y = 1; y < height - 1; y++) {
                  for (let x = 1; x < width - 1; x++) {
                    const a = actual[(y * width + x) * 4]! < 180
                    const b = expected[((y + dy) * width + x + dx) * 4]! < 180
                    if (a && b) intersection++
                    if (a || b) union++
                  }
                }
                best = Math.max(best, intersection / union)
              }
            }
            return best
          },
          {
            x: title.transform[4]!,
            y: title.transform[5]!,
            size: title.height,
            textWidth: title.width,
            width: first.view[2]!,
            height: first.view[3]!,
          },
        )
        expect(
          overlap,
          'PDF glyphs should match the same font rendered by the browser',
        ).toBeGreaterThan(0.55)
      }
    } finally {
      await task.destroy()
    }
    await page.screenshot({
      path: test
        .info()
        .outputPath(`arabic-${name.toLowerCase().replaceAll(' ', '-')}.png`),
      fullPage: true,
    })
  }
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  expect(externalRequests).toEqual([])
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 844 })
    expect(
      await page.evaluate(() => window.document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320)
  }
})

async function expectThumbnailInk(canvas: Locator) {
  await expect(canvas).toBeVisible({ timeout: 20_000 })
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        let target: HTMLCanvasElement
        if (element instanceof HTMLImageElement) {
          if (!element.complete || !element.naturalWidth) return 0
          target = document.createElement('canvas')
          target.width = element.naturalWidth
          target.height = element.naturalHeight
          target.getContext('2d')!.drawImage(element, 0, 0)
        } else if (element instanceof HTMLCanvasElement) target = element
        else return 0
        const { data } = target
          .getContext('2d')!
          .getImageData(0, 0, target.width, target.height)
        let ink = 0
        for (let offset = 0; offset < data.length; offset += 4)
          if (
            data[offset + 3]! &&
            data[offset]! < 200 &&
            data[offset + 1]! < 200 &&
            data[offset + 2]! < 200
          )
            ink++
        return ink
      }),
    )
    .toBeGreaterThan(100)
}

async function chooseTemplate(page: Page, name: string) {
  await page.getByRole('button', { name: 'Browse templates' }).click()
  const gallery = page.getByRole('dialog', { name: /Templates/ })
  await gallery
    .getByRole('button', { name: `Inspect ${name}`, exact: true })
    .click()
  await gallery
    .getByRole('button', { name: 'Use template', exact: true })
    .click()
  await expect(gallery).toHaveCount(0)
}

function builderLanguageTrigger(page: Page) {
  return page.getByRole('banner').locator('.language-trigger')
}

async function selectBuilderLanguage(page: Page, language: Language) {
  const trigger = builderLanguageTrigger(page)
  await trigger.press('Enter')
  await page
    .getByRole('banner')
    .getByRole('button', { name: languageNames[language], exact: true })
    .click()
  await expect(trigger).toContainText(languageNames[language])
}

async function showWorkspacePreview(page: Page, language: Language = 'en') {
  const switcher = page.getByRole('group', {
    name: translate(language, 'Workspace view'),
  })
  if (await switcher.isVisible())
    await switcher
      .getByRole('button', {
        name: translate(language, 'Preview'),
        exact: true,
      })
      .click()
}

async function showWorkspaceEdit(page: Page) {
  const switcher = page.getByRole('group', { name: 'Workspace view' })
  if (await switcher.isVisible())
    await switcher.getByRole('button', { name: 'Edit', exact: true }).click()
}

async function finishBuilderSetup(page: Page) {
  const english = page.getByRole('button', { name: 'English', exact: true })
  const template = page.getByRole('button', { name: 'Use this template' })
  const workspace = page.locator('.editor-pane:visible, .preview-pane:visible')
  await expect(english.or(template).or(workspace).first()).toBeVisible()
  if (await english.isVisible()) {
    await english.click()
    await expect(template.or(workspace).first()).toBeVisible()
  }
  if (await template.isVisible()) await template.click()
}

async function loadWorkspaceExample(page: Page) {
  await finishBuilderSetup(page)
  await showWorkspacePreview(page)
  await page.locator('.preview-toolbar .example-button').click()
}

async function openDocumentActions(page: Page) {
  await showWorkspacePreview(page)
  await page
    .locator('.preview-toolbar')
    .getByLabel('Document actions', { exact: true })
    .click()
}

async function preview(page: Page) {
  await showWorkspacePreview(page)
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled({
    timeout: 20_000,
  })
  const canvas = page.getByRole('img', { name: /CV preview, page/ })
  await expect(canvas).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Preview template' }),
  ).toHaveCount(0)
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const target = element as HTMLCanvasElement
        const context = target.getContext('2d')
        if (!context || !target.width) return 0
        const { data } = context.getImageData(0, 0, target.width, target.height)
        let ink = 0
        for (let offset = 0; offset < data.length; offset += 4) {
          if (
            data[offset + 3]! > 0 &&
            data[offset]! < 200 &&
            data[offset + 1]! < 200 &&
            data[offset + 2]! < 200
          )
            ink++
        }
        return ink
      }),
    )
    .toBeGreaterThan(500)
}

async function downloadBytes(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream()
  if (!stream) throw new Error('Download stream unavailable')
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

test('builder samples load without PDF assets and remain selectable after image failure', async ({
  page,
}) => {
  const pdfRequests: string[] = []
  page.on('request', (request) => {
    if (/react-pdf|pdf\.worker|PdfCanvas|\/Document-/i.test(request.url()))
      pdfRequests.push(request.url())
  })
  await page.goto('./builder/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  const choice = page.getByRole('button', { name: 'Inspect 003', exact: true })
  await expectThumbnailInk(choice.locator('img'))
  await expect(page.locator('.template-thumbnail canvas')).toHaveCount(0)
  expect(pdfRequests).toEqual([])
  await page.route('**/builder-thumbnails/*.webp', (route) => route.abort())
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Choose a template' }),
  ).toBeVisible()
  await expect(choice.locator('.thumbnail-placeholder')).toContainText(
    'Preview unavailable',
  )
  await choice.click()
  await expect(choice).toHaveAttribute('aria-pressed', 'true')
  expect(pdfRequests).toEqual([])
  await page
    .getByRole('button', { name: 'Use this template', exact: true })
    .click()
  await expect(page.getByLabel('Full name', { exact: true })).toBeEditable()
})

test('empty CVs start with template samples before editing and resume entered content', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90_000)
  await page.goto('./builder/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  const entry = page.getByRole('region', { name: 'Choose a template' })
  await expect(
    page.getByRole('heading', { name: 'Choose a template' }),
  ).toBeFocused()
  await expect(entry.getByRole('button', { name: /^Inspect / })).toHaveCount(30)
  await expect(page.getByRole('group', { name: 'Workspace view' })).toHaveCount(
    0,
  )
  await expect(page.getByLabel('Full name', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Accent color', { exact: true })).toHaveCount(0)
  const defaultChoice = entry.getByRole('button', {
    name: 'Inspect 002',
    exact: true,
  })
  await expect(defaultChoice).toHaveAttribute('aria-pressed', 'true')
  await expectThumbnailInk(defaultChoice.locator('img'))
  for (const width of isMobile ? [390, 320] : [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(
      entry.getByRole('button', { name: 'Use this template' }),
    ).toBeInViewport()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    const grid = await entry
      .locator('.template-options')
      .evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(' ').length,
      )
    expect(grid).toBe(isMobile ? 2 : 3)
    const first = await entry
      .getByRole('button', { name: 'Inspect 001', exact: true })
      .boundingBox()
    expect(first!.y + first!.height).toBeLessThan(844)
  }
  await page.screenshot({
    path: test.info().outputPath('template-start.png'),
    fullPage: true,
  })
  const entryResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    entryResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  const candidate = entry.getByRole('button', {
    name: 'Inspect 001',
    exact: true,
  })
  await candidate.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(candidate).toHaveAttribute('aria-pressed', 'true')
  await expect(candidate).toBeFocused()
  await expect(defaultChoice).toHaveAttribute('aria-pressed', 'false')
  await expect(
    entry.getByRole('region', { name: 'CV preview text' }),
  ).toHaveCount(0)
  await expect(entry.getByRole('button', { name: 'Download PDF' })).toHaveCount(
    0,
  )
  await expect(entry.locator('.pdf-paper')).toHaveCount(0)
  await expectThumbnailInk(candidate.locator('img'))
  await expect(
    entry.getByRole('button', { name: 'Use this template', exact: true }),
  ).toBeInViewport()
  await page.screenshot({
    path: test.info().outputPath('template-start-selection.png'),
    fullPage: true,
  })
  const selectionResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    selectionResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  await page.keyboard.press('Escape')
  await expect(candidate).toBeFocused()
  await expect(candidate).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Full name', { exact: true })).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.templateId,
        storageKey,
      ),
    )
    .toBe('modern')
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').cv,
        storageKey,
      ),
    )
    .toEqual(createEmptyCv())
  await entry
    .getByRole('button', { name: 'Use this template', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Personal details' }),
  ).toBeFocused()
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('')
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.templateId,
        storageKey,
      ),
    )
    .toBe('classic')
  await page.reload()
  await expect(entry).toBeVisible()
  await expect(
    entry.getByRole('button', { name: 'Inspect 001', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await entry.getByRole('button', { name: 'Use this template' }).click()
  await page.getByLabel('Full name', { exact: true }).fill('Taylor Returning')
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').cv?.personal?.fullName,
        storageKey,
      ),
    )
    .toBe('Taylor Returning')
  await page.reload()
  await expect(entry).toHaveCount(0)
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Taylor Returning',
  )
})

test('appearance-only drafts retain styling through opening template selection', async ({
  page,
}) => {
  const document = createDocument('sidebar')
  document.appearance = {
    ...document.appearance,
    accent: '#8c4255',
    colors: { headings: '#913355', accent: '#a53b12' },
    fontSize: 12,
    pageSize: 'LETTER',
  }
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: { version: 2, ...document } },
  )
  await page.goto('./builder/')
  await expect(
    page.getByRole('button', { name: 'Inspect 003', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Use this template' }).click()
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await expect(page.locator('.selected-template-details')).toHaveText(
    'Browse templates',
  )
  await expect(page.getByLabel('Accent', { exact: true })).toHaveValue(
    '#a53b12',
  )
  await expect(
    page.getByText('Palette: Original', { exact: true }),
  ).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Large' })).toBeChecked()
  await expect(page.getByLabel('Paper size')).toHaveValue('LETTER')
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
        storageKey,
      ),
    )
    .toEqual({ version: 2, ...document })
  await page.reload()
  await page.getByRole('button', { name: 'Inspect 002', exact: true }).click()
  await page.getByRole('button', { name: 'Use this template' }).click()
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').appearance,
        storageKey,
      ),
    )
    .toEqual({
      templateId: 'modern',
      accent: '#177568',
      language: 'en',
      fontSize: 12,
      pageSize: 'LETTER',
    })
})

test('custom contact labels persist, validate, export, restore and reset', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '018')
  await page.getByRole('button', { name: /About you/ }).click()
  const labels = {
    location: 'My address',
    email: 'Work email',
    phone: 'Call me',
    website: 'My portfolio',
    linkedin: 'Professional network',
  }
  const fields = [
    ['Location', labels.location],
    ['Email', labels.email],
    ['Phone', labels.phone],
    ['Website', labels.website],
    ['Linkedin', labels.linkedin],
  ] as const
  async function savedLabels() {
    return page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? '{}').cv?.contactLabels ?? null,
      storageKey,
    )
  }
  async function edit() {
    const switcher = page.getByRole('group', { name: 'Workspace view' })
    if (await switcher.isVisible())
      await switcher.getByRole('button', { name: 'Edit', exact: true }).click()
  }
  for (const [label, value] of fields) {
    const toggle = page.getByRole('button', {
      name: `Edit contact label: ${label}`,
      exact: true,
    })
    await toggle.focus()
    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await page
      .getByLabel(`Contact label: ${label}`, { exact: true })
      .fill(value)
  }
  const input = page.getByLabel('Contact label: Location', { exact: true })
  await input.fill('  My address  ')
  await input.blur()
  await expect(input).toHaveValue('My address')
  await expect.poll(savedLabels).toEqual(labels)
  await input.fill('W'.repeat(81))
  await expect(page.getByRole('alert')).toHaveText(
    'Use a single line of up to 80 characters.',
  )
  await expect.poll(savedLabels).toEqual(labels)
  await input.fill(labels.location)
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue(
    'alex@example.com',
  )
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await input.scrollIntoViewIfNeeded()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    const bounds = await input.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    await page.screenshot({
      path: test.info().outputPath(`contact-label-editor-${width}.png`),
      fullPage: true,
    })
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await page.reload()
  await page
    .getByRole('button', { name: 'Edit contact label: Location', exact: true })
    .click()
  await expect(input).toHaveValue(labels.location)
  await selectBuilderLanguage(page, 'fr')
  await expect(
    page.getByLabel('Libell\u00e9 : Lieu', { exact: true }),
  ).toHaveValue(labels.location)
  await selectBuilderLanguage(page, 'en')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '002')
  await page.getByRole('button', { name: /About you/ }).click()
  await expect(
    page.getByRole('button', { name: /^Edit contact label:/ }),
  ).toHaveCount(0)
  await expect.poll(savedLabels).toEqual(labels)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '010')
  await page.getByRole('button', { name: /About you/ }).click()
  await page
    .getByRole('button', { name: 'Edit contact label: Email', exact: true })
    .click()
  await expect(
    page.getByLabel('Contact label: Email', { exact: true }),
  ).toHaveValue(labels.email)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '018')
  await page.getByLabel('Headings', { exact: true }).fill('#913355')
  await page.getByRole('button', { name: 'Reset colors', exact: true }).click()
  await expect.poll(savedLabels).toEqual(labels)
  await openDocumentActions(page)
  const backupPending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backupBytes = await downloadBytes(await backupPending)
  expect(JSON.parse(backupBytes.toString()).cv.contactLabels).toEqual(labels)
  await preview(page)
  for (const label of Object.values(labels))
    await expect(
      page.getByRole('region', { name: 'CV preview text' }),
    ).toContainText(label)
  const pdfPending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
  const task = getDocument({
    data: new Uint8Array(await downloadBytes(await pdfPending)),
    useSystemFonts: true,
  })
  try {
    const pdf = await task.promise
    const text: string[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const pdfPage = await pdf.getPage(number)
      text.push(
        (await pdfPage.getTextContent()).items
          .filter((item) => 'str' in item)
          .map((item) => item.str)
          .join(' '),
      )
    }
    for (const value of Object.values(labels))
      expect(text.join(' ').replace(/\s/g, '')).toContain(
        value.replace(/\s/g, ''),
      )
  } finally {
    await task.destroy()
  }
  await edit()
  await loadWorkspaceExample(page)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Use example', exact: true })
    .click()
  await expect.poll(savedLabels).toBeNull()
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'contact-labels-backup.json',
    mimeType: 'application/json',
    buffer: backupBytes,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await expect.poll(savedLabels).toEqual(labels)
  await page.getByRole('button', { name: /About you/ }).click()
  await page
    .getByRole('button', { name: 'Edit contact label: Location', exact: true })
    .click()
  await page
    .getByRole('button', {
      name: 'Use default contact label: Location',
      exact: true,
    })
    .click()
  await expect(input).toHaveValue('')
  const remaining = {
    email: labels.email,
    phone: labels.phone,
    website: labels.website,
    linkedin: labels.linkedin,
  }
  await expect.poll(savedLabels).toEqual(remaining)
  await openDocumentActions(page)
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Start over', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Choose a template' }),
  ).toBeVisible()
  await expect.poll(savedLabels).toBeNull()
})

test('custom section headings persist, validate, export, restore and reset', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  async function edit() {
    const switcher = page.getByRole('group', { name: 'Workspace view' })
    if (await switcher.isVisible())
      await switcher.getByRole('button', { name: 'Edit', exact: true }).click()
  }
  async function savedHeadings() {
    return page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key) ?? '{}').cv?.headings ?? null,
      storageKey,
    )
  }
  await page.getByRole('button', { name: /Summary/ }).click()
  const disclosure = page.getByText('Edit heading: Profile', { exact: true })
  await disclosure.focus()
  await page.keyboard.press('Enter')
  const input = page.getByLabel('Profile heading', { exact: true })
  await input.fill('  My Profile  ')
  await input.blur()
  await expect(input).toHaveValue('My Profile')
  await expect.poll(savedHeadings).toEqual({ summary: 'My Profile' })
  await input.fill('x'.repeat(81))
  await expect(page.getByRole('alert')).toHaveText(
    'Use a single line of up to 80 characters.',
  )
  await expect.poll(savedHeadings).toEqual({ summary: 'My Profile' })
  await input.fill('My Profile')
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    const bounds = await input.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    await page.screenshot({
      path: test.info().outputPath(`heading-editor-${width}.png`),
      fullPage: true,
    })
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await page.reload()
  await page.getByRole('button', { name: /Summary/ }).click()
  await page.getByText('Edit heading: Profile', { exact: true }).click()
  await expect(input).toHaveValue('My Profile')
  await selectBuilderLanguage(page, 'fr')
  await page.getByText('Modifier le titre : Profil', { exact: true }).click()
  await expect(page.getByLabel('Titre : Profil', { exact: true })).toHaveValue(
    'My Profile',
  )
  await selectBuilderLanguage(page, 'en')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '005')
  await page.getByRole('button', { name: /Summary/ }).click()
  await page.getByText('Edit heading: Summary', { exact: true }).click()
  await expect(page.getByLabel('Summary heading', { exact: true })).toHaveValue(
    'My Profile',
  )
  await page.getByRole('button', { name: /Skills & extras/ }).click()
  for (const [label, value] of [
    ['Additional Information', 'More About Me'],
    ['Languages', 'Spoken Words'],
    ['Certifications', 'My Credentials'],
  ] as const) {
    await page.getByText(`Edit heading: ${label}`, { exact: true }).click()
    await page.getByLabel(`${label} heading`, { exact: true }).fill(value)
  }
  await page
    .getByLabel('Certifications', { exact: true })
    .fill('Example certificate')
  const headings = {
    summary: 'My Profile',
    additionalInformation: 'More About Me',
    languages: 'Spoken Words',
    certifications: 'My Credentials',
  }
  await expect.poll(savedHeadings).toEqual(headings)
  await openDocumentActions(page)
  const backupPending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backupBytes = await downloadBytes(await backupPending)
  expect(JSON.parse(backupBytes.toString()).cv.headings).toEqual(headings)
  await preview(page)
  const pdfPending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
  const task = getDocument({
    data: new Uint8Array(await downloadBytes(await pdfPending)),
    useSystemFonts: true,
  })
  try {
    const pdf = await task.promise
    const text: string[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const pdfPage = await pdf.getPage(number)
      text.push(
        (await pdfPage.getTextContent()).items
          .filter((item) => 'str' in item)
          .map((item) => item.str)
          .join(' '),
      )
    }
    for (const value of Object.values(headings))
      expect(text.join(' ')).toContain(value)
  } finally {
    await task.destroy()
  }
  await edit()
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await page.getByLabel('Headings', { exact: true }).fill('#913355')
  await page.getByRole('button', { name: 'Reset colors', exact: true }).click()
  await expect.poll(savedHeadings).toEqual(headings)
  await chooseTemplate(page, '002')
  await page.getByRole('button', { name: /Skills & extras/ }).click()
  await expect(
    page.getByText('Edit heading: Additional Information', { exact: true }),
  ).toHaveCount(0)
  await loadWorkspaceExample(page)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Use example', exact: true })
    .click()
  await expect.poll(savedHeadings).toBeNull()
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'headings-backup.json',
    mimeType: 'application/json',
    buffer: backupBytes,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await expect.poll(savedHeadings).toEqual(headings)
  await page.getByRole('button', { name: /Summary/ }).click()
  await page.getByText('Edit heading: Summary', { exact: true }).click()
  await page
    .getByRole('button', { name: 'Use default heading: Summary', exact: true })
    .click()
  await expect(page.getByLabel('Summary heading', { exact: true })).toHaveValue(
    '',
  )
  await expect.poll(savedHeadings).toEqual({
    additionalInformation: 'More About Me',
    languages: 'Spoken Words',
    certifications: 'My Credentials',
  })
  await openDocumentActions(page)
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Start over', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Choose a template' }),
  ).toBeVisible()
  await expect.poll(savedHeadings).toBeNull()
})

test('custom color roles persist until a template switch and survive backups, previews and reset', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await expect(page.getByLabel('Surface', { exact: true })).toHaveCount(0)
  await chooseTemplate(page, '003')
  await page.getByLabel('Headings', { exact: true }).fill('#913355')
  await page.getByLabel('Subtitles & details', { exact: true }).fill('#345678')
  await page.getByLabel('Body text', { exact: true }).fill('#263947')
  await page.getByLabel('Accent', { exact: true }).fill('#a53b12')
  await page.getByLabel('Surface', { exact: true }).fill('#eeeeee')
  await page.getByLabel('Headings', { exact: true }).fill('#ffffff')
  await expect(page.getByText('Low contrast on white paper.')).toBeVisible()
  await page.getByLabel('Headings', { exact: true }).fill('#913355')
  const colors = {
    headings: '#913355',
    details: '#345678',
    body: '#263947',
    accent: '#a53b12',
    surface: '#eeeeee',
  }
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.colors,
        storageKey,
      ),
    )
    .toEqual(colors)
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    for (const input of await page.locator('.color-inputs input').all()) {
      const bounds = await input.boundingBox()
      expect(bounds).not.toBeNull()
      expect(bounds!.x).toBeGreaterThanOrEqual(0)
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    }
    await page.screenshot({
      path: test.info().outputPath(`color-settings-${width}.png`),
      fullPage: true,
    })
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await page.reload()
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await expect(page.getByLabel('Headings', { exact: true })).toHaveValue(
    colors.headings,
  )
  await expect(page.getByLabel('Surface', { exact: true })).toHaveValue(
    colors.surface,
  )
  await chooseTemplate(page, '003')
  await expect(page.getByLabel('Surface', { exact: true })).toHaveValue(
    colors.surface,
  )
  await chooseTemplate(page, '004')
  await expect(page.getByLabel('Surface', { exact: true })).toHaveValue(
    '#dfdfdf',
  )
  await expect(page.getByLabel('Accent', { exact: true })).toHaveValue(
    '#177568',
  )
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.colors ??
          null,
        storageKey,
      ),
    )
    .toBeNull()
  for (const [label, value] of [
    ['Headings', colors.headings],
    ['Subtitles & details', colors.details],
    ['Body text', colors.body],
    ['Accent', colors.accent],
    ['Surface', colors.surface],
  ]) {
    await page.getByLabel(label!, { exact: true }).fill(value!)
  }
  await openDocumentActions(page)
  const backupPending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backup = JSON.parse(
    (await downloadBytes(await backupPending)).toString(),
  )
  expect(backup.appearance.colors).toEqual(colors)
  await preview(page)
  const pdfPending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
  const task = getDocument({
    data: new Uint8Array(await downloadBytes(await pdfPending)),
    useSystemFonts: true,
  })
  try {
    const pdf = await task.promise
    const operators = await (await pdf.getPage(1)).getOperatorList()
    const fills = JSON.stringify(
      operators.argsArray.filter(
        (_, index) => operators.fnArray[index] === OPS.setFillRGBColor,
      ),
    )
    for (const color of [
      colors.headings,
      colors.details,
      colors.body,
      colors.surface,
    ])
      expect(fills).toContain(color)
    const strokes = JSON.stringify(
      operators.argsArray.filter(
        (_, index) => operators.fnArray[index] === OPS.setStrokeRGBColor,
      ),
    )
    expect(strokes).toContain(colors.accent)
  } finally {
    await task.destroy()
  }
  const switcher = page.getByRole('group', { name: 'Workspace view' })
  if (await switcher.isVisible())
    await switcher.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('button', { name: 'Reset colors' }).click()
  await expect(page.getByLabel('Accent', { exact: true })).toHaveValue(
    '#177568',
  )
  await expect(page.getByLabel('Surface', { exact: true })).toHaveValue(
    '#dfdfdf',
  )
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.colors ??
          null,
        storageKey,
      ),
    )
    .toBeNull()
})

test('brand stays on one line without crowding header actions', async ({
  page,
}) => {
  await page.goto('./builder/')
  await page.evaluate(() => document.fonts.ready)
  const brand = page.getByRole('link', { name: 'Siravuno home' })
  const actions = page.locator('.header-actions')

  await expect(page).toHaveTitle(/Siravuno/)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /Siravuno/,
  )

  for (const width of [
    1440, 1200, 1199, 960, 959, 800, 700, 699, 390, 360, 359, 320,
  ]) {
    await page.setViewportSize({ width, height: 1000 })
    const textBounds = await brand
      .getByText('Siravuno', { exact: true })
      .evaluate((text) => {
        const range = document.createRange()
        range.selectNodeContents(text)
        const lines = Array.from(range.getClientRects()).filter(
          (rect) => rect.width > 0,
        )
        return {
          lineCount: lines.length,
          right: range.getBoundingClientRect().right,
        }
      })
    expect(textBounds.lineCount, `Brand line count at ${width}px`).toBe(1)
    const brandBox = await brand.boundingBox()
    const actionsBox = await actions.boundingBox()
    if (!brandBox || !actionsBox) throw new Error('Header must be visible')
    expect(
      textBounds.right,
      `Brand text bounds at ${width}px`,
    ).toBeLessThanOrEqual(brandBox.x + brandBox.width + 1)
    expect(
      brandBox.x + brandBox.width,
      `Header spacing at ${width}px`,
    ).toBeLessThanOrEqual(actionsBox.x)
    expect(
      actionsBox.x + actionsBox.width,
      `Header width at ${width}px`,
    ).toBeLessThanOrEqual(width)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `Page width at ${width}px`,
    ).toBeLessThanOrEqual(width)
  }
})

test('preview toolbar keeps document actions after PDF download in every language', async ({
  page,
}) => {
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  const header = page.getByRole('banner')
  for (const language of ['en', 'fr', 'ar'] as const) {
    await selectBuilderLanguage(page, language)
    await expect(
      header.locator('.save-status, .example-button, .document-actions'),
    ).toHaveCount(0)
    const toolbar = page
      .getByRole('region', { name: translate(language, 'Document preview') })
      .locator('.preview-toolbar')
    const status = toolbar.getByRole('status')
    const example = toolbar.getByRole('button', {
      name: translate(language, 'Load example'),
    })
    const menu = toolbar.getByLabel(translate(language, 'Document actions'))
    const download = toolbar.getByRole('button', {
      name: translate(language, 'Download PDF'),
    })
    await page.evaluate(() => document.fonts.ready)
    for (const width of [1440, 800, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 })
      await showWorkspacePreview(page, language)
      await expect(toolbar.locator('.preview-label, .live-dot')).toHaveCount(0)
      await expect(status).toHaveText(translate(language, 'Saved'))
      await expect(download).toBeEnabled()
      const bounds = await toolbar.boundingBox()
      if (!bounds) throw new Error('The preview toolbar must be visible')
      let previous: typeof bounds | undefined
      for (const control of [status, example, download, menu]) {
        const box = await control.boundingBox()
        if (!box) throw new Error('Every preview action must be visible')
        expect(box.x).toBeGreaterThanOrEqual(bounds.x)
        expect(box.x + box.width).toBeLessThanOrEqual(
          bounds.x + bounds.width + 1,
        )
        if (previous && (width === 1440 || control === menu)) {
          expect(box.y + box.height / 2).toBeCloseTo(
            previous.y + previous.height / 2,
            0,
          )
          if (language === 'ar')
            expect(box.x + box.width).toBeLessThan(previous.x)
          else expect(previous.x + previous.width).toBeLessThan(box.x)
        }
        previous = box
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
      if (width === 320) {
        await menu.click()
        const items = toolbar.locator('.document-menu-items')
        await expect(items.getByRole('button')).toHaveText(
          ['Download backup', 'Restore backup', 'Start over'].map((label) =>
            translate(language, label),
          ),
        )
        await expect(items.getByRole('link')).toHaveCount(0)
        const popup = await items.boundingBox()
        if (!popup) throw new Error('Document actions must open on mobile')
        expect(popup.x).toBeGreaterThanOrEqual(bounds.x)
        expect(popup.x + popup.width).toBeLessThanOrEqual(
          bounds.x + bounds.width + 1,
        )
        await menu.click()
      }
    }
    await example.focus()
    await page.keyboard.press('Tab')
    await expect(download).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(menu).toBeFocused()
  }
})

test('preview stays anchored while the editor scrolls and overflows independently', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Side-by-side layout is checked with desktop wheel input')
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await page.getByRole('button', { name: /Experience$/ }).click()
  await preview(page)

  const pane = page.getByRole('region', {
    name: 'Document preview',
    exact: true,
  })
  await expect(pane.getByRole('button', { name: 'Load example' })).toBeVisible()
  await expect(pane.getByLabel('Document actions')).toBeVisible()
  const editor = page.locator('.editor-pane')
  for (const width of [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 1100 })
    await page.evaluate(() => window.scrollTo(0, 0))
    const editorBox = await editor.boundingBox()
    if (!editorBox) throw new Error('Editor must be visible')
    const headerBox = await page.getByRole('banner').boundingBox()
    if (!headerBox) throw new Error('Header must be visible')
    const headerBottom = headerBox.y + headerBox.height
    await expect
      .poll(() =>
        pane.evaluate((element) => element.scrollHeight - element.clientHeight),
      )
      .toBeLessThanOrEqual(1)
    await page.mouse.move(editorBox.x + 50, editorBox.y + 100)
    await page.mouse.wheel(0, 350)
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(100)
    await expect
      .poll(async () => (await pane.boundingBox())?.y)
      .toBeCloseTo(headerBottom, 0)
    expect((await editor.boundingBox())!.y).toBeLessThan(editorBox.y - 100)
    expect(await pane.evaluate((element) => element.scrollTop)).toBe(0)

    await page.setViewportSize({ width, height: 500 })
    await expect
      .poll(() =>
        pane.evaluate((element) => element.scrollHeight - element.clientHeight),
      )
      .toBeGreaterThan(100)
    const paneBox = await pane.boundingBox()
    if (!paneBox) throw new Error('Preview must be visible')
    expect(paneBox.y).toBeCloseTo(headerBottom, 0)
    expect(paneBox.y + paneBox.height).toBeLessThanOrEqual(500)
    const documentScroll = await page.evaluate(() => window.scrollY)
    await page.mouse.move(paneBox.x + paneBox.width / 2, paneBox.y + 100)
    await page.mouse.wheel(0, 300)
    await expect
      .poll(() => pane.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0)
    expect(await page.evaluate(() => window.scrollY)).toBe(documentScroll)
    await page.mouse.wheel(0, 2000)
    await expect
      .poll(() =>
        pane.evaluate(
          (element) =>
            element.scrollHeight - element.clientHeight - element.scrollTop,
        ),
      )
      .toBeLessThanOrEqual(1)
    await page.mouse.wheel(0, 300)
    expect(await page.evaluate(() => window.scrollY)).toBe(documentScroll)
    const keyboardScroll = await pane.evaluate((element) => element.scrollTop)
    await pane.focus()
    await expect(pane).toBeFocused()
    await page.keyboard.press('Home')
    await expect
      .poll(() => pane.evaluate((element) => element.scrollTop))
      .toBeLessThan(keyboardScroll)
  }
})

test('mobile preview keeps normal page scrolling', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tabs retain their page-scrolling behavior')
  await page.setViewportSize({ width: 390, height: 500 })
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await preview(page)
  const pane = page.getByRole('region', {
    name: 'Document preview',
    exact: true,
  })
  await expect(pane).toHaveCSS('position', 'relative')
  await expect(pane).toHaveCSS('overflow-y', 'visible')
  await page
    .getByRole('button', { name: 'Next preview page' })
    .scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect(await pane.evaluate((element) => element.scrollTop)).toBe(0)
  await page
    .getByRole('group', { name: 'Workspace view' })
    .getByRole('button', { name: 'Edit', exact: true })
    .click()
  await expect(pane).toBeHidden()
  await expect(page.getByRole('button', { name: 'Load example' })).toBeHidden()
  await expect(page.getByLabel('Document actions')).toBeHidden()
  await expect(page.getByLabel('Full name', { exact: true })).toBeVisible()
})

test('personal details place portrait beside full name and stack below 360px', async ({
  page,
}) => {
  await page.goto('./builder/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'Use this template' }).click()
  const fullName = page.getByLabel('Full name', { exact: true })
  const portrait = page.getByLabel('Portrait', { exact: true })
  await fullName.focus()
  await page.keyboard.press('Tab')
  await expect(portrait).toBeFocused()

  const titlePositions = new Map<number, number>()
  for (const state of ['empty', 'uploaded', 'replaced', 'removed']) {
    if (state === 'uploaded' || state === 'replaced') {
      const previousImage =
        state === 'replaced'
          ? await page
              .getByRole('img', { name: 'Your portrait' })
              .getAttribute('src')
          : null
      const image = await page.evaluate((currentState) => {
        const canvas = document.createElement('canvas')
        canvas.width = 80
        canvas.height = 100
        const context = canvas.getContext('2d')!
        context.fillStyle = currentState === 'uploaded' ? '#3456a0' : '#b97657'
        context.fillRect(0, 0, 80, 100)
        return canvas.toDataURL('image/png').split(',')[1]!
      }, state)
      const pendingChooser = page.waitForEvent('filechooser')
      if (state === 'uploaded') await portrait.press('Enter')
      else
        await page
          .getByRole('button', { name: 'Replace portrait', exact: true })
          .click()
      await (
        await pendingChooser
      ).setFiles({
        name: 'fictional-portrait.png',
        mimeType: 'image/png',
        buffer: Buffer.from(image, 'base64'),
      })
      await page.getByRole('button', { name: 'Apply', exact: true }).click()
      await expect(
        page.getByRole('img', { name: 'Your portrait' }),
      ).toBeVisible()
      if (previousImage)
        await expect(
          page.getByRole('img', { name: 'Your portrait' }),
        ).not.toHaveAttribute('src', previousImage)
      await expect(portrait).toHaveAttribute('title', 'Replace portrait')
    } else if (state === 'removed') {
      await page.getByRole('button', { name: 'Remove portrait' }).click()
      await expect(
        page.getByRole('img', { name: 'Your portrait' }),
      ).toHaveCount(0)
      await expect(portrait).toHaveAttribute('title', 'Upload portrait')
    }
    for (const width of [1440, 390, 360, 359, 320]) {
      await page.setViewportSize({ width, height: 1000 })
      const nameBox = await fullName.locator('..').boundingBox()
      const portraitBox = await page.locator('.portrait-field').boundingBox()
      const titleBox = await page
        .getByLabel('Professional title', { exact: true })
        .locator('..')
        .boundingBox()
      expect(nameBox).not.toBeNull()
      expect(portraitBox).not.toBeNull()
      expect(titleBox).not.toBeNull()
      if (!nameBox || !portraitBox || !titleBox)
        throw new Error('Personal details fields must be visible')
      const portraitInputBox = await portrait.boundingBox()
      expect(portraitInputBox).not.toBeNull()
      expect(portraitInputBox!.width).toBe(42)
      expect(portraitInputBox!.height).toBe(42)
      expect(portraitInputBox!.x).toBeGreaterThanOrEqual(portraitBox.x)
      expect(portraitInputBox!.x + portraitInputBox!.width).toBeLessThanOrEqual(
        portraitBox.x + portraitBox.width,
      )
      if (state === 'empty') titlePositions.set(width, titleBox.y)
      else expect(titleBox.y).toBeCloseTo(titlePositions.get(width)!, 0)
      expect(portraitBox.width).toBeCloseTo(nameBox.width, 0)
      if (width >= 360) {
        expect(portraitBox.y).toBeCloseTo(nameBox.y, 0)
        expect(portraitBox.x).toBeGreaterThan(nameBox.x + nameBox.width)
        const nameInputBox = await fullName.boundingBox()
        expect(nameInputBox).not.toBeNull()
        expect(portraitInputBox!.y).toBeCloseTo(nameInputBox!.y, 0)
        const nameLabelBox = await fullName
          .locator('..')
          .locator('label')
          .boundingBox()
        const portraitLabelBox = await page
          .locator('.portrait-field label')
          .boundingBox()
        expect(nameLabelBox).not.toBeNull()
        expect(portraitLabelBox).not.toBeNull()
        expect(portraitLabelBox!.y).toBeCloseTo(nameLabelBox!.y, 0)
      } else {
        expect(portraitBox.x).toBeCloseTo(nameBox.x, 0)
        expect(portraitBox.y).toBeGreaterThan(nameBox.y + nameBox.height)
      }
      expect(titleBox.y).toBeGreaterThan(portraitBox.y + portraitBox.height)
      expect(titleBox.x).toBeCloseTo(nameBox.x, 0)
      expect(titleBox.width).toBeCloseTo(
        portraitBox.x + portraitBox.width - nameBox.x,
        0,
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
      if (
        (state === 'empty' || state === 'uploaded') &&
        (width === 1440 || width === 390)
      )
        await page.screenshot({
          path: test.info().outputPath(`portrait-${state}-${width}.png`),
          fullPage: true,
        })
    }
  }
})

test('edit, reload, choose a template, and download a real text PDF', async ({
  page,
  context,
  baseURL,
}) => {
  if (!baseURL) throw new Error('A production preview baseURL is required')
  const expectedURL = new URL(baseURL)
  const errors: string[] = []
  const unexpectedRequests: string[] = []
  const failedRequests: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  context.on('request', (request) => {
    if (!/^https?:/.test(request.url())) return
    if (request.url() === analyticsScriptURL) return
    const requestURL = new URL(request.url())
    if (
      requestURL.origin !== expectedURL.origin ||
      !requestURL.pathname.startsWith(expectedURL.pathname)
    )
      unexpectedRequests.push(request.url())
  })
  context.on('response', (response) => {
    if (response.status() >= 400)
      failedRequests.push(`${response.status()} ${response.url()}`)
  })
  context.on('requestfailed', (request) => {
    if (/^https?:/.test(request.url()))
      failedRequests.push(`${request.failure()?.errorText} ${request.url()}`)
  })
  await page.goto('./builder/')
  await expect(page).toHaveURL(new URL('builder/', baseURL).href)
  await expect(page.locator('.workspace-heading')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'Use this template' }).click()
  await page.getByLabel('Full name', { exact: true }).fill('Taylor Example')
  await page
    .getByLabel('Professional title', { exact: true })
    .fill('Software Engineer')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page
    .getByRole('textbox', { name: 'Professional summary', exact: true })
    .fill('Building thoughtful, accessible software.')
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').cv?.summary,
        storageKey,
      ),
    )
    .toBe('Building thoughtful, accessible software.')
  await page.reload()
  await expect(page).toHaveURL(new URL('builder/', baseURL).href)
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Taylor Example',
  )
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '001')
  await expect(page.locator('.selected-template-details')).toHaveText(
    'Browse templates',
  )
  await page.getByLabel('Accent', { exact: true }).fill('#3456a0')
  await page.getByLabel('Paper size').selectOption('LETTER')
  await preview(page)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('Taylor-Example-CV.pdf')
  const bytes = await downloadBytes(download)
  const pdfDocument = await PDFDocument.load(bytes)
  expect(pdfDocument.getPageCount()).toBe(1)
  expect(pdfDocument.getPage(0).getSize().width).toBe(612)
  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  })
  const parsed = await loadingTask.promise
  const text = (await (await parsed.getPage(1)).getTextContent()).items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ')
  expect(text).toContain('Taylor Example')
  expect(text).toContain('Building thoughtful, accessible software.')
  await loadingTask.destroy()
  expect(errors).toEqual([])
  expect(unexpectedRequests).toEqual([])
  expect(failedRequests).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: test.info().outputPath('builder-preview.png'),
    fullPage: true,
  })
})

test('backup, confirmed reset, and restore preserve the document', async ({
  page,
}) => {
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Alex Morgan',
  )
  await openDocumentActions(page)
  const pending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const bytes = await downloadBytes(await pending)
  await openDocumentActions(page)
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await showWorkspaceEdit(page)
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Alex Morgan',
  )
  await openDocumentActions(page)
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Start over', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Choose a template' }),
  ).toBeVisible()
  await expect(page.getByLabel('Full name', { exact: true })).toHaveCount(0)
  await finishBuilderSetup(page)
  await showWorkspacePreview(page)
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: bytes,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Alex Morgan',
  )
  await preview(page)
})

test('proficiency display persists, restores and follows template capabilities', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const document = createDocument('sidebar')
  document.cv.personal.fullName = 'Avery Example'
  document.cv.skills = [
    { id: 'rated', name: 'Service design', level: 3 },
    { id: 'unrated', name: 'Research', level: null },
  ]
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
    },
    { key: storageKey, value: JSON.stringify({ version: 2, ...document }) },
  )
  async function edit() {
    const switcher = page.getByRole('group', { name: 'Workspace view' })
    if (await switcher.isVisible())
      await switcher.getByRole('button', { name: 'Edit', exact: true }).click()
  }
  async function skills() {
    await edit()
    await page.getByRole('button', { name: /Skills & extras/ }).click()
  }
  async function pdfText() {
    await preview(page)
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download PDF' }).click()
    const task = getDocument({
      data: new Uint8Array(await downloadBytes(await pending)),
      useSystemFonts: true,
    })
    try {
      const pdf = await task.promise
      const content = await (await pdf.getPage(1)).getTextContent()
      return content.items
        .filter((item) => 'str' in item)
        .map((item) => item.str)
        .join(' ')
    } finally {
      await task.destroy()
    }
  }
  await page.goto('./builder/')
  await skills()
  const display = page.getByRole('combobox', { name: 'Proficiency display' })
  await expect(display).toHaveValue('both')
  await expect(display.getByRole('option')).toHaveText([
    'Bar only',
    'Text only',
    'Both',
  ])
  await display.selectOption('bar')
  await display.focus()
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Remove skill 1' }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    page.getByLabel('Skill name', { exact: true }).first(),
  ).toBeFocused()
  const viewport = page.viewportSize()!
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await expect(display).toBeVisible()
    const bounds = (await display.boundingBox())!
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
    expect(
      await page.evaluate(() => window.document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    if (width === 320)
      await page.screenshot({
        path: test.info().outputPath('proficiency-editor-320.png'),
        fullPage: true,
      })
  }
  await page.setViewportSize(viewport)
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  expect(await pdfText()).not.toContain('Intermediate')
  await expect(
    page.getByRole('region', { name: 'CV preview text' }),
  ).toContainText('Service design: Intermediate')
  await page.screenshot({
    path: test.info().outputPath('proficiency-bar.png'),
    fullPage: true,
  })
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance
            ?.skillProficiencyDisplay,
        storageKey,
      ),
    )
    .toBe('bar')
  await page.reload()
  await skills()
  await expect(display).toHaveValue('bar')
  await openDocumentActions(page)
  const pending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backup = await downloadBytes(await pending)
  expect(JSON.parse(backup.toString()).appearance.skillProficiencyDisplay).toBe(
    'bar',
  )
  await edit()
  await display.selectOption('text')
  await showWorkspacePreview(page)
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'proficiency-backup.json',
    mimeType: 'application/json',
    buffer: backup,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await skills()
  await expect(display).toHaveValue('bar')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '001')
  await skills()
  await expect(display).toHaveCount(0)
  await expect(
    page.getByLabel('Proficiency', { exact: true }).first(),
  ).toHaveValue('3')
  expect(await pdfText()).toContain('Intermediate')
  await edit()
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '003')
  await skills()
  await expect(display).toHaveValue('bar')
  for (const mode of ['text', 'both']) {
    await display.selectOption(mode)
    const text = await pdfText()
    expect(text).toContain('Intermediate')
    expect(text).toContain('Research')
    expect(text).not.toContain('Unrated')
    await page.screenshot({
      path: test.info().outputPath(`proficiency-${mode}.png`),
      fullPage: true,
    })
    await skills()
  }
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '013')
  await skills()
  await expect(display).toHaveValue('both')
  await display.selectOption('dots')
  expect(await pdfText()).not.toContain('Intermediate')
  await expect(
    page.getByRole('region', { name: 'CV preview text' }),
  ).toContainText('Service design: Intermediate')
  await page.screenshot({
    path: test.info().outputPath('framed-dots-preview.png'),
    fullPage: true,
  })
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance
            ?.skillProficiencyDisplay,
        storageKey,
      ),
    )
    .toBe('dots')
  await page.reload()
  await skills()
  await expect(display).toHaveValue('dots')
  await openDocumentActions(page)
  const dotsDownload = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const dotsBackup = await downloadBytes(await dotsDownload)
  expect(
    JSON.parse(dotsBackup.toString()).appearance.skillProficiencyDisplay,
  ).toBe('dots')
  await edit()
  await display.selectOption('text')
  await showWorkspacePreview(page)
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'dots-backup.json',
    mimeType: 'application/json',
    buffer: dotsBackup,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await skills()
  await expect(display).toHaveValue('dots')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '003')
  await skills()
  await expect(display).toHaveValue('both')
  await expect(
    display.getByRole('option', { name: 'Dots', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '013')
  await skills()
  await expect(display).toHaveValue('dots')
  await expect(
    page.getByLabel('Proficiency', { exact: true }).first(),
  ).toHaveValue('3')
})

test('portrait framing supports apply, cancel, touch, keyboard, templates and backups', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  const source = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 300
    const context = canvas.getContext('2d')!
    for (const [index, color] of ['#e02020', '#20b040', '#2040e0'].entries()) {
      context.fillStyle = color
      context.fillRect(index * 300, 0, 300, 300)
    }
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  const upload = () =>
    page.getByLabel('Portrait', { exact: true }).setInputFiles({
      name: 'fictional-landscape.png',
      mimeType: 'image/png',
      buffer: Buffer.from(source, 'base64'),
    })
  const dialog = page.getByRole('dialog', {
    name: 'Adjust portrait',
    exact: true,
  })
  const horizontal = dialog.getByLabel('Horizontal position', { exact: true })
  const vertical = dialog.getByLabel('Vertical position', { exact: true })
  const zoom = dialog.getByLabel('Portrait zoom', { exact: true })
  const portrait = page.getByRole('img', { name: 'Your portrait', exact: true })
  const saved = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      storageKey,
    )
  const sample = () =>
    portrait.evaluate((element) => {
      const image = element as HTMLImageElement
      const canvas = document.createElement('canvas')
      canvas.width = 1
      canvas.height = 1
      const context = canvas.getContext('2d')!
      context.drawImage(image, -255, -255)
      return Array.from(context.getImageData(0, 0, 1, 1).data)
    })

  await upload()
  await expect(horizontal).toBeEnabled()
  await expect(vertical).toBeDisabled()
  await expect(
    dialog.getByRole('button', { name: 'Close dialog' }),
  ).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(
    dialog.getByRole('button', { name: 'Apply', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    dialog.getByRole('button', { name: 'Close dialog' }),
  ).toBeFocused()
  await expect(page.locator('.portrait-crop')).toHaveAttribute(
    'data-shape',
    'circle',
  )
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    const bounds = await dialog.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    await expect(
      dialog.getByRole('button', { name: 'Apply', exact: true }),
    ).toBeInViewport()
    await page.screenshot({
      path: test.info().outputPath(`portrait-framing-${width}.png`),
    })
  }
  const accessibility = await new AxeBuilder({ page })
    .include('.portrait-dialog')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await expect(portrait).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(portrait).toHaveCount(0)

  await upload()
  await horizontal.focus()
  await horizontal.press('End')
  await expect(horizontal).toHaveValue('1')
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect
    .poll(async () => (await saved()).cv?.personal?.portraitFraming?.x)
    .toBe(1)
  expect((await sample())[2]).toBeGreaterThan(200)
  expect((await sample())[0]).toBeLessThan(60)
  const firstPortrait = await portrait.getAttribute('src')

  await upload()
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(portrait).toHaveAttribute('src', firstPortrait!)
  const adjust = page.getByRole('button', {
    name: 'Adjust portrait',
    exact: true,
  })
  await adjust.click()
  const frame = await page.locator('.portrait-crop').boundingBox()
  if (!frame) throw new Error('Portrait frame must be visible')
  const startX = frame.x + frame.width / 3
  const startY = frame.y + frame.height / 2
  if (isMobile) {
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: startX, y: startY }],
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: startX + 60, y: startY }],
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await session.detach()
  } else {
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX + 60, startY, { steps: 5 })
    await page.mouse.up()
  }
  expect(Number(await horizontal.inputValue())).toBeLessThan(1)
  await expect(portrait).toHaveAttribute('src', firstPortrait!)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(adjust).toBeFocused()
  await expect(portrait).toHaveAttribute('src', firstPortrait!)

  await adjust.click()
  await dialog.getByRole('button', { name: 'Reset portrait framing' }).click()
  await expect(horizontal).toHaveValue('0.5')
  await expect(vertical).toHaveValue('0.5')
  await expect(zoom).toHaveValue('1')
  await zoom.focus()
  await zoom.press('End')
  await expect(zoom).toHaveValue('4')
  await horizontal.focus()
  await horizontal.press('Home')
  await vertical.focus()
  await vertical.press('End')
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect
    .poll(async () => (await saved()).cv?.personal?.portraitFraming?.zoom)
    .toBe(4)
  expect((await sample())[0]).toBeGreaterThan(200)
  expect((await sample())[2]).toBeLessThan(60)
  const applied = (await saved()).cv.personal
  expect(applied.portraitFraming).toMatchObject({ x: 0, y: 1, zoom: 4 })
  expect(applied.portraitFraming.source.length).toBeLessThanOrEqual(600_000)
  expect(
    await page.evaluate(async (data) => {
      const image = new Image()
      image.src = data
      await image.decode()
      return image.naturalWidth / image.naturalHeight
    }, applied.portraitFraming.source),
  ).toBe(3)
  await page.reload()
  await adjust.click()
  await expect(horizontal).toHaveValue('0')
  await expect(vertical).toHaveValue('1')
  await expect(zoom).toHaveValue('4')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()

  await page.getByRole('button', { name: /Template & style/ }).click()
  await chooseTemplate(page, '005')
  await page.getByRole('button', { name: /About you/ }).click()
  await adjust.click()
  await expect(page.locator('.portrait-crop')).toHaveAttribute(
    'data-shape',
    'square',
  )
  await expect(zoom).toHaveValue('4')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(portrait).toHaveAttribute('src', applied.portrait)

  await openDocumentActions(page)
  const pending = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backup = await downloadBytes(await pending)
  expect(JSON.parse(backup.toString()).cv.personal).toEqual(applied)
  await showWorkspaceEdit(page)
  await page
    .getByRole('button', { name: 'Remove portrait', exact: true })
    .click()
  await expect
    .poll(async () => (await saved()).cv?.personal?.portraitFraming)
    .toBeUndefined()
  await showWorkspacePreview(page)
  await page.getByLabel('CV backup file').setInputFiles({
    name: 'portrait-backup.json',
    mimeType: 'application/json',
    buffer: backup,
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restore backup', exact: true })
    .click()
  await expect(portrait).toHaveAttribute('src', applied.portrait)
  await adjust.click()
  await expect(horizontal).toHaveValue('0')
  await expect(zoom).toHaveValue('4')
  await expect.poll(async () => (await saved()).cv?.personal).toEqual(applied)
  await page.evaluate((storageKey) => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === storageKey)
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      original.call(this, key, value)
    }
  }, storageKey)
  await horizontal.focus()
  await horizontal.press('End')
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByText(
      'Your changes could not be saved in this browser. Keep this tab open and download a backup.',
      { exact: true },
    ),
  ).toBeVisible()
  expect((await saved()).cv.personal).toEqual(applied)
  await expect(portrait).not.toHaveAttribute('src', applied.portrait)
})

test('legacy portraits retain their appearance and can be reframed without reuploading', async ({
  page,
}) => {
  await page.goto('./builder/')
  const portrait = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const context = canvas.getContext('2d')!
    context.fillStyle = '#3456a0'
    context.fillRect(0, 0, 512, 512)
    return canvas.toDataURL('image/png')
  })
  const draft = createDocument('modern')
  draft.cv.personal.fullName = 'Legacy Example'
  draft.cv.personal.portrait = portrait
  await page.evaluate(
    ({ key, document }) =>
      localStorage.setItem(key, JSON.stringify({ version: 2, ...document })),
    { key: storageKey, document: draft },
  )
  await page.reload()
  await expect(
    page.getByRole('img', { name: 'Your portrait' }),
  ).toHaveAttribute('src', portrait)
  await page
    .getByRole('button', { name: 'Adjust portrait', exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Adjust portrait',
    exact: true,
  })
  await expect(dialog.getByLabel('Horizontal position')).toBeDisabled()
  await expect(dialog.getByLabel('Vertical position')).toBeDisabled()
  await dialog.getByLabel('Portrait zoom').focus()
  await dialog.getByLabel('Portrait zoom').press('End')
  await expect(dialog.getByLabel('Horizontal position')).toBeEnabled()
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').cv?.personal
            ?.portraitFraming,
        storageKey,
      ),
    )
    .toEqual({ source: portrait, x: 0.5, y: 0.5, zoom: 4 })
})

test('portrait, rated skills and ordered references persist and render in every template', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  const portrait = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 80
    canvas.height = 100
    const context = canvas.getContext('2d')!
    context.fillStyle = '#e8efe9'
    context.fillRect(0, 0, 80, 100)
    context.fillStyle = '#3456a0'
    context.beginPath()
    context.arc(40, 88, 30, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#b97657'
    context.beginPath()
    context.arc(40, 35, 17, 0, Math.PI * 2)
    context.fill()
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  await page.getByLabel('Portrait', { exact: true }).setInputFiles({
    name: 'fictional-portrait.png',
    mimeType: 'image/png',
    buffer: Buffer.from(portrait, 'base64'),
  })
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByRole('img', { name: 'Your portrait', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Portrait', { exact: true }).setInputFiles({
    name: 'invalid.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Your portrait', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: /Skills & extras/ }).click()
  await page
    .getByLabel('Skill name', { exact: true })
    .first()
    .fill('Service design')
  await page
    .getByLabel('Proficiency', { exact: true })
    .first()
    .selectOption('5')
  for (const name of ['Jordan Example', 'Casey Example']) {
    await page
      .getByRole('button', { name: 'Add reference', exact: true })
      .click()
    await page.getByLabel('Reference name', { exact: true }).last().fill(name)
    await page
      .getByLabel('Reference organization', { exact: true })
      .last()
      .fill('Example Studio')
    await page
      .getByLabel('Reference email', { exact: true })
      .last()
      .fill(`${name.split(' ')[0]!.toLowerCase()}@example.com`)
  }
  await page.getByRole('button', { name: 'Move reference 2 up' }).click()
  await expect(
    page.getByLabel('Reference name', { exact: true }).first(),
  ).toHaveValue('Casey Example')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(results.violations.map((issue) => issue.id)).toEqual([])
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').cv?.references?.[0]
            ?.name,
        storageKey,
      ),
    )
    .toBe('Casey Example')
  await page.reload()
  await expect(
    page.getByRole('img', { name: 'Your portrait', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: /Skills & extras/ }).click()
  await expect(
    page.getByLabel('Proficiency', { exact: true }).first(),
  ).toHaveValue('5')
  await expect(
    page.getByLabel('Reference name', { exact: true }).first(),
  ).toHaveValue('Casey Example')
  await openDocumentActions(page)
  const pendingBackup = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Download backup', exact: true })
    .click()
  const backup = JSON.parse(
    (await downloadBytes(await pendingBackup)).toString(),
  )
  expect(backup.version).toBe(2)
  expect(backup.cv.personal.portrait).toMatch(/^data:image\/jpeg;base64,/)
  expect(backup.cv.personal.portrait.length).toBeLessThanOrEqual(270_000)
  expect(backup.cv.skills[0]).toMatchObject({
    name: 'Service design',
    level: 5,
  })
  expect(backup.cv.references[0].name).toBe('Casey Example')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await chooseTemplate(page, '003')
  await page.getByLabel('Paper size').selectOption('LETTER')
  for (const template of [
    '003',
    '001',
    '002',
    '004',
    '005',
    '006',
    '007',
    '008',
    '009',
    '010',
    '011',
    '012',
    '013',
    '014',
    '015',
    '016',
    '017',
    '018',
    '019',
    '020',
    '021',
    '022',
    '023',
    '024',
    '025',
    '026',
    '027',
    '028',
    '029',
    '030',
  ]) {
    if (template !== '003') {
      await page.getByRole('button', { name: /06 Template & style/ }).click()
      await chooseTemplate(page, template)
    }
    await preview(page)
    await expect(page.locator('.preview-status')).toHaveCount(0)
    await expect(page.locator('.preview-pagination')).toBeVisible()
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download PDF' }).click()
    const bytes = await downloadBytes(await pending)
    const task = getDocument({
      data: new Uint8Array(bytes),
      useSystemFonts: true,
    })
    const pdf = await task.promise
    try {
      const text = (
        await Promise.all(
          Array.from({ length: pdf.numPages }, async (_, index) => {
            const items = (
              await (await pdf.getPage(index + 1)).getTextContent()
            ).items.filter((item) => 'str' in item)
            if ((template === '005' || template === '006') && index === 0) {
              const summary = items.find(
                (item) =>
                  item.str === (template === '006' ? 'Profile' : 'SUMMARY'),
              )!
              const header = items.filter(
                (item) =>
                  item.str.trim() && item.transform[5] > summary.transform[5],
              )
              const firstPage = await pdf.getPage(1)
              for (const item of header)
                expect(item.transform[4] + item.width).toBeLessThanOrEqual(
                  firstPage.view[2]! - (template === '006' ? 113 : 134) + 1,
                )
            }
            if (
              template === '004' ||
              template === '005' ||
              template === '006' ||
              template === '007' ||
              template === '008' ||
              template === '009' ||
              template === '010' ||
              template === '011' ||
              template === '012' ||
              template === '013' ||
              template === '014' ||
              template === '015' ||
              template === '016' ||
              template === '017' ||
              template === '018' ||
              template === '019' ||
              template === '021' ||
              template === '022' ||
              template === '023' ||
              template === '024' ||
              template === '025' ||
              template === '026' ||
              template === '027' ||
              template === '028' ||
              template === '029' ||
              template === '030'
            ) {
              const body = items.filter(
                (item) => item.str.trim() && item.transform[5] > 40,
              )
              expect(body.at(-1)?.str.trim()).not.toMatch(
                /^(PROFILE|SUMMARY|ABOUT ME|EXPERIENCE|CAREER EXPERIENCE|EMPLOYMENT HISTORY|PROFESSIONAL EXPERIENCE|EDUCATION|SKILLS|TECHNICAL SKILLS|AREAS OF EXPERTISE|LANGUAGES|PROJECTS|CERTIFICATIONS|ADDITIONAL INFORMATION|REFERENCES)$/i,
              )
            }
            return items.map((item) => item.str).join(' ')
          }),
        )
      ).join(' ')
      for (const value of [
        'Alex Morgan',
        'Service design',
        ...(['009', '010', '012', '013', '014', '015', '017', '022'].includes(
          template,
        )
          ? []
          : ['Expert']),
        'Casey Example',
        'casey@example.com',
        'Jordan Example',
      ])
        expect(text.toLowerCase()).toContain(value.toLowerCase())
      expect(text).not.toContain('[object Object]')
      expect(
        (await (await pdf.getPage(1)).getOperatorList()).fnArray,
      ).toContain(OPS.paintImageXObject)
    } finally {
      await task.destroy()
    }
    if (template === '004') {
      await page.screenshot({
        path: test.info().outputPath('traditional-portrait-preview.png'),
        fullPage: true,
      })
    }
    if (template === '005') {
      await page.screenshot({
        path: test.info().outputPath('prime-ats-portrait-preview.png'),
        fullPage: true,
      })
    }
    if (template === '009') {
      await expect
        .poll(() =>
          page
            .getByRole('img', { name: /CV preview, page/ })
            .evaluate((element) => {
              const canvas = element as HTMLCanvasElement
              const context = canvas.getContext('2d')!
              return [2, Math.floor(canvas.height / 2), canvas.height - 2].map(
                (height) =>
                  Array.from(
                    context.getImageData(canvas.width - 2, height, 1, 1).data,
                  ).slice(0, 3),
              )
            }),
        )
        .toEqual([
          [12, 45, 77],
          [12, 45, 77],
          [12, 45, 77],
        ])
    }
    if (
      template === '006' ||
      template === '007' ||
      template === '008' ||
      template === '009' ||
      template === '010' ||
      template === '011' ||
      template === '012' ||
      template === '013' ||
      template === '014' ||
      template === '015' ||
      template === '016' ||
      template === '017' ||
      template === '018' ||
      template === '019'
    ) {
      await expect
        .poll(() =>
          page
            .getByRole('img', { name: /CV preview, page/ })
            .evaluate((element) => {
              const canvas = element as HTMLCanvasElement
              const context = canvas.getContext('2d')!
              const pixels = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
              ).data
              let ink = 0
              for (let index = 0; index < pixels.length; index += 4) {
                if (
                  pixels[index]! < 180 &&
                  pixels[index + 1]! < 180 &&
                  pixels[index + 2]! < 180
                )
                  ink++
              }
              return ink
            }),
        )
        .toBeGreaterThan(500)
      await page.screenshot({
        path: test
          .info()
          .outputPath(
            template === '019'
              ? 'atelier-portrait-preview.png'
              : template === '018'
                ? 'confetti-portrait-preview.png'
                : template === '017'
                  ? 'flora-portrait-preview.png'
                  : template === '016'
                    ? 'editorial-portrait-preview.png'
                    : template === '015'
                      ? 'numbered-portrait-preview.png'
                      : template === '014'
                        ? 'botanical-portrait-preview.png'
                        : template === '013'
                          ? 'framed-portrait-preview.png'
                          : template === '012'
                            ? 'charcoal-portrait-preview.png'
                            : template === '011'
                              ? 'sage-portrait-preview.png'
                              : template === '010'
                                ? 'ruled-portrait-preview.png'
                                : template === '009'
                                  ? 'columnar-portrait-preview.png'
                                  : template === '008'
                                    ? 'timeline-portrait-preview.png'
                                    : template === '007'
                                      ? 'executive-portrait-preview.png'
                                      : 'pure-ats-portrait-preview.png',
          ),
        fullPage: true,
      })
    }
    if (template === '003') {
      const samples = await page
        .getByRole('img', { name: /CV preview, page/ })
        .evaluate((element) => {
          const canvas = element as HTMLCanvasElement
          const context = canvas.getContext('2d')!
          return [2, Math.floor(canvas.height / 2), canvas.height - 2].map(
            (height) => Array.from(context.getImageData(2, height, 1, 1).data),
          )
        })
      for (const pixel of samples)
        expect(pixel.slice(0, 3)).toEqual([16, 82, 73])
      await page.screenshot({
        path: test.info().outputPath('sidebar-portrait-preview.png'),
        fullPage: true,
      })
    }
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
})

test('corrupt data is not overwritten by editing or reload', async ({
  page,
}) => {
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, '{"version":99}')
  }, storageKey)
  await page.goto('./builder/')
  await expect(page.getByRole('alert')).toContainText(
    'saved data has not been changed',
  )
  await page.getByLabel('Full name', { exact: true }).fill('Unsaved Example')
  await page.getByLabel('Professional title', { exact: true }).fill('Designer')
  await page.reload()
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBe('{"version":99}')
  await expect(page.getByRole('alert')).toBeVisible()
})

test('removed template IDs fall back without discarding content', async ({
  page,
}) => {
  const document = createDocument('removed-template')
  document.cv = createExampleCv()
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: { version: 1, ...document } },
  )
  await page.goto('./builder/')
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue(
    'Alex Morgan',
  )
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await expect(page.locator('.selected-template-details')).toHaveText(
    'Browse templates',
  )
  await page.getByRole('button', { name: 'Browse templates' }).click()
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: 'Inspect 002', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Close template gallery' }).click()
  await preview(page)
  await expect(page.locator('.preview-status')).toHaveCount(0)
  await expect(page.locator('.preview-pagination')).toBeVisible()
})

test('storage write failure is actionable and does not prevent PDF export', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
  })
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await expect(page.getByRole('alert')).toContainText('download a backup')
  await preview(page)
})

test('editor and template controls have no automated accessibility violations', async ({
  page,
}) => {
  await page.goto('./builder/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'Use this template' }).click()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Full name', { exact: true })).toBeFocused()
  const editorResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    editorResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await page.getByRole('button', { name: 'Browse templates' }).focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Close template gallery' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Browse templates' }),
  ).toBeFocused()
  const designResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    designResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
})

test('template gallery opens at the applied template after cancelling another candidate', async ({
  page,
  isMobile,
}) => {
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  const browse = page.getByRole('button', { name: 'Browse templates' })
  const gallery = page.getByRole('dialog', { name: /Templates/ })
  const applied = gallery.getByRole('button', {
    name: 'Inspect 030',
    exact: true,
  })
  await browse.click()
  await applied.click()
  await gallery.getByRole('button', { name: 'Use template' }).click()
  for (const width of isMobile ? [390, 320] : [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 900 })
    await browse.click()
    await expect(applied).toHaveAttribute('aria-pressed', 'true')
    await expect(applied).toBeInViewport({ ratio: 1 })
    await expect(
      gallery.getByRole('button', { name: 'Close template gallery' }),
    ).toBeFocused()
    expect(
      await gallery
        .locator('.gallery-browser')
        .evaluate((element) => element.scrollTop),
    ).toBeGreaterThan(0)
    await expect(
      gallery.getByRole('button', { name: /^Inspect / }).first(),
    ).toHaveAccessibleName('Inspect 001')
    await gallery.screenshot({
      path: test.info().outputPath(`applied-template-${width}.png`),
    })
    await gallery
      .getByRole('button', { name: 'Inspect 001', exact: true })
      .click()
    await page.keyboard.press('Escape')
    await expect(browse).toBeFocused()
  }
  await browse.click()
  await expect(applied).toHaveAttribute('aria-pressed', 'true')
  await expect(applied).toBeInViewport({ ratio: 1 })
})

test('template gallery supports thumbnails, cancellation and responsive selection without a preview, filters or totals', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90_000)
  await page.goto('./builder/')
  await loadWorkspaceExample(page)
  await page.getByLabel('Full name', { exact: true }).fill('Jordan Gallery')
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await page.getByLabel('Accent', { exact: true }).fill('#3456a0')
  await page.getByText('Large', { exact: true }).click()
  await page.getByLabel('Paper size').selectOption('LETTER')
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) ?? '{}').appearance?.pageSize,
        storageKey,
      ),
    )
    .toBe('LETTER')
  const before = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  )
  expect(
    (await page.locator('.selected-template').boundingBox())!.height,
  ).toBeLessThan(150)
  await page.getByRole('button', { name: 'Browse templates' }).click()
  const gallery = page.getByRole('dialog', { name: /Templates/ })
  await expect(
    gallery.getByRole('button', { name: 'Close template gallery' }),
  ).toBeFocused()
  await expect(gallery.getByRole('searchbox')).toHaveCount(0)
  await expect(gallery.getByRole('combobox')).toHaveCount(0)
  await expect(
    gallery.getByRole('heading', { name: 'Templates', exact: true }),
  ).toHaveText('Templates')
  await expect(gallery.getByText(/^\d+ templates?$/)).toHaveCount(0)
  await expect(gallery.getByRole('button', { name: /^Inspect / })).toHaveCount(
    30,
  )
  await expect(
    gallery.getByRole('button', { name: 'Inspect 002', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await gallery.getByRole('button', { name: 'Close template gallery' }).focus()
  await page.keyboard.press('Shift+Tab')
  expect(
    await gallery.evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Browse templates' }),
  ).toBeFocused()
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      storageKey,
    ),
  ).toEqual(before)
  await page.getByRole('button', { name: 'Browse templates' }).click()
  for (const width of isMobile ? [390, 320] : [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await gallery.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true)
    expect(
      await gallery
        .locator('.gallery-browser')
        .evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true)
  }
  for (const option of await gallery.locator('.template-option').all()) {
    await option.scrollIntoViewIfNeeded()
    await expectThumbnailInk(option.locator('img'))
  }
  await page.setViewportSize({ width: isMobile ? 390 : 1440, height: 900 })
  await expectThumbnailInk(
    gallery
      .getByRole('button', { name: 'Inspect 001', exact: true })
      .locator('img'),
  )
  await expectThumbnailInk(
    gallery
      .getByRole('button', { name: 'Inspect 002', exact: true })
      .locator('img'),
  )
  await gallery.screenshot({
    path: test.info().outputPath('template-gallery.png'),
  })
  const galleryResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    galleryResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  await gallery
    .getByRole('button', { name: 'Inspect 001', exact: true })
    .click()
  await expect(
    gallery.getByRole('button', { name: 'Inspect 001', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect(
    (await gallery.locator('.gallery-header').boundingBox())!.y,
  ).toBeGreaterThanOrEqual((await gallery.boundingBox())!.y)
  await expect(
    gallery.getByRole('region', { name: 'CV preview text' }),
  ).toHaveCount(0)
  await expect(
    gallery.getByRole('region', { name: 'Template CV preview' }),
  ).toHaveCount(0)
  await expect(gallery.locator('.pdf-paper')).toHaveCount(0)
  await expect(gallery.locator('.gallery-browser')).toBeVisible()
  await expect(
    gallery.getByRole('button', { name: 'Use template' }),
  ).toBeInViewport()
  await gallery.screenshot({
    path: test.info().outputPath('template-inspection.png'),
  })
  const inspectionResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    inspectionResults.violations.map((issue) => ({
      id: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  ).toEqual([])
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      storageKey,
    ),
  ).toEqual(before)
  await gallery
    .getByRole('button', { name: 'Inspect 003', exact: true })
    .click()
  await gallery.getByRole('button', { name: 'Close template gallery' }).click()
  await page.getByRole('button', { name: 'Browse templates' }).click()
  await expect(gallery.getByRole('button', { name: /^Inspect / })).toHaveCount(
    30,
  )
  await expect(
    gallery.getByRole('button', { name: 'Inspect 002', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await gallery
    .getByRole('button', { name: 'Inspect 003', exact: true })
    .click()
  await gallery.getByRole('button', { name: 'Use template' }).click()
  await expect(gallery).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).appearance.templateId,
        storageKey,
      ),
    )
    .toBe('sidebar')
  const after = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  )
  expect(after.cv).toEqual(before.cv)
  expect(after.appearance).toEqual({
    templateId: 'sidebar',
    accent: '#177568',
    language: 'en',
    fontSize: 12,
    pageSize: 'LETTER',
  })
  await page.reload()
  await page.getByRole('button', { name: /06 Template & style/ }).click()
  await expect(page.locator('.selected-template-details')).toHaveText(
    'Browse templates',
  )
  await page.getByRole('button', { name: 'Browse templates' }).click()
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: 'Inspect 003', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
})
