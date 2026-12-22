import { X } from 'lucide-react'
import { SocialMetadata } from './SocialMetadata.tsx'
import { PublicFooter } from './PublicFooter.tsx'
import { PublicHeader } from './PublicHeader.tsx'
import { CatalogThumbnail } from './catalog.tsx'
import { builderPath, publicPagePath } from './paths.ts'
import {
  overviewCopy,
  publicLanguages,
  type PublicLanguage,
} from './content.ts'
import {
  catalogNumbers,
  galleryCopy,
  publicTemplateNumbers,
} from './template-content.ts'

export function TemplatePages({
  base,
  language,
}: {
  base: string
  language: PublicLanguage
}) {
  const copy = galleryCopy[language]
  const common = overviewCopy[language]
  const path = 'templates/'
  const title = copy.heading
  return (
    <html lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={copy.description} />
        <SocialMetadata
          base={base}
          language={language}
          title={title}
          description={copy.description}
          path={path}
        />
        <link
          rel="canonical"
          href={`https://siravuno.com${publicPagePath(base, language, path)}`}
        />
        {publicLanguages.map((alternative) => (
          <link
            key={alternative}
            rel="alternate"
            hrefLang={alternative}
            href={`https://siravuno.com${publicPagePath(base, alternative, path)}`}
          />
        ))}
        <link rel="stylesheet" href={`${base}${language}/overview.css`} />
      </head>
      <body>
        <a className="skip-link" href="#templates">
          {common.skip}
        </a>
        <PublicHeader
          base={base}
          language={language}
          pathForLanguage={(alternative) =>
            publicPagePath(base, alternative, path)
          }
        />
        <main id="templates">
          <section className="introduction" aria-labelledby="page-title">
            <h1 id="page-title">{copy.heading}</h1>
            <p className="lead">{copy.description}</p>
          </section>
          <ul
            className="showcase-grid template-grid home-frame"
            aria-label={copy.heading}
          >
            {catalogNumbers.map((candidate) => {
              const sample = publicTemplateNumbers.find(
                (number) => number === candidate,
              )
              const item = sample ? copy.templates[sample] : undefined
              const label = item?.name ?? `${copy.templateLabel} ${candidate}`
              return (
                <li key={candidate} data-template-number={candidate}>
                  <a
                    className="template-card"
                    href={builderPath(base, candidate)}
                    aria-label={`${copy.useTemplate}: ${label}`}
                    data-template-preview
                    data-template-label={label}
                  >
                    <CatalogThumbnail
                      base={base}
                      language={language}
                      number={candidate}
                      sizes="(max-width: 640px) calc(50vw - 26px), (max-width: 880px) calc(50vw - 38px), (max-width: 1176px) calc(25vw - 28px), 266px"
                      alt={
                        item?.imageAlt ?? `${copy.previewHeading} · ${label}`
                      }
                    />
                    <span>
                      {copy.templateLabel} <bdi>{candidate}</bdi>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
          <dialog
            className="template-preview"
            aria-labelledby="template-preview-title"
          >
            <span id="template-preview-title" hidden>
              {copy.previewHeading}
            </span>
            <button
              type="button"
              data-template-close
              aria-label={copy.closePreview}
              title={copy.closePreview}
            >
              <X size={24} aria-hidden="true" />
            </button>
            <div
              className="template-preview-stage"
              tabIndex={0}
              role="region"
              aria-label={copy.previewHeading}
            >
              <img data-template-image width={1100} height={1555} alt="" />
            </div>
            <div className="template-preview-actions">
              <a
                className="button button-primary"
                data-template-use
                href={builderPath(base)}
              >
                {copy.useTemplate}
              </a>
            </div>
          </dialog>
        </main>
        <PublicFooter base={base} language={language} />
        <script src={`${base}template-preview.js`} defer />
      </body>
    </html>
  )
}
