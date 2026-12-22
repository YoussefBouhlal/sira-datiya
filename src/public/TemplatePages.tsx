import { ArrowRight } from 'lucide-react'
import { SocialMetadata } from './SocialMetadata.tsx'
import { PublicFooter } from './PublicFooter.tsx'
import { PublicHeader } from './PublicHeader.tsx'
import { CatalogThumbnail } from './catalog.tsx'
import { builderPath, homepagePath, publicPagePath } from './paths.ts'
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
          <div className="template-breadcrumb">
            <a href={homepagePath(base, language)}>{copy.overview}</a>
          </div>
          <section className="introduction" aria-labelledby="page-title">
            <h1 id="page-title">{copy.heading}</h1>
            <p className="lead">{copy.description}</p>
          </section>
          <section className="template-grid" aria-label={copy.heading}>
            {catalogNumbers.map((candidate) => {
              const sample = publicTemplateNumbers.find(
                (number) => number === candidate,
              )
              const item = sample ? copy.templates[sample] : undefined
              const label = item?.name ?? `${copy.templateLabel} ${candidate}`
              return (
                <article key={candidate} data-template-number={candidate}>
                  <CatalogThumbnail
                    base={base}
                    language={language}
                    number={candidate}
                    sizes="(max-width: 660px) 86vw, (max-width: 960px) 43vw, 340px"
                    alt={item?.imageAlt ?? `${copy.previewHeading} · ${label}`}
                  />
                  <h2>{label}</h2>
                  {item && <p>{item.description}</p>}
                  <div className="catalog-actions">
                    <a
                      className="builder-link"
                      href={builderPath(base, candidate)}
                      aria-label={`${copy.useTemplate}: ${label}`}
                    >
                      {copy.useTemplate}
                    </a>
                  </div>
                </article>
              )
            })}
          </section>
          <section className="export-section" aria-labelledby="export-heading">
            <p>{copy.availability}</p>
            <h2 id="export-heading">{common.exportHeading}</h2>
            <p>{common.exportNote}</p>
            <p>{copy.applyNote}</p>
            <a className="builder-link" href={builderPath(base)}>
              {common.builder}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </section>
        </main>
        <PublicFooter base={base} language={language} />
      </body>
    </html>
  )
}
