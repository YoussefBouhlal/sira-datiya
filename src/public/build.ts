import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Plugin, ViteDevServer } from 'vite'
import { Overview } from './Overview.tsx'
import { TemplatePages } from './TemplatePages.tsx'
import { Help } from './Help.tsx'
import { NotFound } from './NotFound.tsx'
import { publicLanguages, type PublicLanguage } from './content.ts'
import { publicPagePaths, selectShowcaseNumbers } from './template-content.ts'
import { publicPagePath } from './paths.ts'

export function publicOverview(
  base: string,
  analyticsEnabled: boolean,
): Plugin {
  let analyticsChunk: string | undefined
  const showcase = selectShowcaseNumbers()
  const pages = publicLanguages.flatMap((language: PublicLanguage) => [
    {
      path: publicPagePath('', language),
      element: (analyticsScript?: string) =>
        createElement(Overview, { base, language, showcase, analyticsScript }),
    },
    {
      path: publicPagePath('', language, 'templates/'),
      element: (analyticsScript?: string) =>
        createElement(TemplatePages, { base, language, analyticsScript }),
    },
    {
      path: publicPagePath('', language, 'help/'),
      element: (analyticsScript?: string) =>
        createElement(Help, { base, language, analyticsScript }),
    },
    {
      path: publicPagePath('', language, 'privacy/'),
      element: () => createElement(Help, { base, language, page: 'privacy' }),
    },
    {
      path: publicPagePath('', language, 'terms/'),
      element: (analyticsScript?: string) =>
        createElement(Help, { base, language, page: 'terms', analyticsScript }),
    },
    {
      path: publicPagePath('', language, 'contact/'),
      element: (analyticsScript?: string) =>
        createElement(Help, {
          base,
          language,
          page: 'contact',
          analyticsScript,
        }),
    },
  ])
  const html = (element: ReactElement) =>
    `<!doctype html>${renderToStaticMarkup(element)}`
  const notFoundHtml = html(createElement(NotFound, { base }))
  const overviewCss = ['../styles/site-header.css', './overview.css']
    .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
    .join('\n')
  const htmlPaths = new Set([
    '/index.html',
    '/builder/index.html',
    '/404.html',
    ...pages.map((page) => `/${page.path}index.html`),
  ])
  const installNotFound =
    (server: Pick<ViteDevServer, 'middlewares'>) => () => {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url || '/', 'http://localhost').pathname
        if (
          htmlPaths.has(path) ||
          !['GET', 'HEAD'].includes(request.method || '') ||
          !request.headers.accept?.includes('text/html')
        )
          return next()
        response.statusCode = 404
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(request.method === 'HEAD' ? undefined : notFoundHtml)
      })
    }
  const resources = [
    {
      fileName: '404.html',
      contentType: 'text/html; charset=utf-8',
      source: notFoundHtml,
    },
    ...publicLanguages.map((language) => ({
      fileName: `${language}/overview.css`,
      contentType: 'text/css; charset=utf-8',
      source: overviewCss,
    })),
    ...publicLanguages.flatMap((language) =>
      (
        [
          ['dm-sans', 'dm-sans', 400],
          ['dm-sans-500', 'dm-sans', 500],
          ['dm-sans-600', 'dm-sans', 600],
          ['newsreader', 'newsreader', 400],
        ] as const
      ).map(([asset, family, weight]) => ({
        fileName: `${language}/${asset}.woff2`,
        contentType: 'font/woff2',
        source: readFileSync(
          new URL(
            `../../node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`,
            import.meta.url,
          ),
        ),
      })),
    ),
    {
      fileName: 'robots.txt',
      contentType: 'text/plain; charset=utf-8',
      source: `User-agent: *\nAllow: /\n\nSitemap: https://siravuno.com${base}sitemap.xml\n`,
    },
    {
      fileName: 'sitemap.xml',
      contentType: 'application/xml; charset=utf-8',
      source: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${publicLanguages.flatMap((language) => publicPagePaths.map((path) => `<url><loc>https://siravuno.com${publicPagePath(base, language, path)}</loc></url>`)).join('')}</urlset>`,
    },
  ]
  return {
    name: 'siravuno-public-overview',
    buildStart() {
      if (
        analyticsEnabled &&
        this.environment.config.isProduction &&
        this.environment.config.command === 'build'
      ) {
        analyticsChunk = this.emitFile({
          type: 'chunk',
          id: fileURLToPath(
            new URL('../lib/analytics-entry.ts', import.meta.url),
          ),
        })
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url || '/', 'http://localhost').pathname
        const resource = resources.find(
          (entry) => path === `${base}${entry.fileName}`,
        )
        if (resource) {
          response.setHeader('Content-Type', resource.contentType)
          response.end(resource.source)
          return
        }
        const page = pages.find(
          (candidate) =>
            path === `${base}${candidate.path}` ||
            (candidate.path !== '' &&
              path === `${base}${candidate.path.slice(0, -1)}`),
        )
        if (!page) return next()
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(html(page.element()))
      })
      return installNotFound(server)
    },
    configurePreviewServer: installNotFound,
    generateBundle() {
      const analyticsScript = analyticsChunk
        ? `${base}${this.getFileName(analyticsChunk)}`
        : undefined
      for (const page of pages)
        this.emitFile({
          type: 'asset',
          fileName: `${page.path}index.html`,
          source: html(page.element(analyticsScript)),
        })
      for (const resource of resources) {
        this.emitFile({
          type: 'asset',
          fileName: resource.fileName,
          source: resource.source,
        })
      }
    },
  }
}
