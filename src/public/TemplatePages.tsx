import { ArrowRight } from 'lucide-react'
import { SocialMetadata } from './SocialMetadata.tsx'
import { PublicSampleImage } from './PublicSampleImage.tsx'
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
  type PublicTemplateNumber,
} from './template-content.ts'

export function TemplatePages({
  base,
  language,
  number,
}: {
  base: string
  language: PublicLanguage
  number?: PublicTemplateNumber
}) {
  const copy = galleryCopy[language]
  const common = overviewCopy[language]
  const template = number ? copy.templates[number] : undefined
  const path = number ? `templates/${number}/` : 'templates/'
  const title = template ? `${template.name} | ${copy.heading}` : copy.heading
  return (
    <html lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta
          name="description"
          content={template?.description ?? copy.description}
        />
        <SocialMetadata
          base={base}
          language={language}
          title={title}
          description={template?.description ?? copy.description}
          path={path}
          number={number}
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
            {number && (
              <a href={publicPagePath(base, language, 'templates/')}>
                {copy.heading}
              </a>
            )}
          </div>
          <section className="introduction" aria-labelledby="page-title">
            <h1 id="page-title">{template?.name ?? copy.heading}</h1>
            <p className="lead">{template?.description ?? copy.description}</p>
          </section>
          {number && template ? (
            <>
              <figure className="template-example">
                <div className="sample-stage template-detail-stage">
                  <PublicSampleImage
                    base={base}
                    language={language}
                    number={number}
                    placement="detail"
                    alt={template.imageAlt}
                  />
                </div>
                <figcaption>
                  <span>{copy.previewHeading}</span>
                  <span>{common.fictional}</span>
                </figcaption>
              </figure>
              <section
                className="template-guidance"
                aria-labelledby="use-heading"
              >
                <h2 id="use-heading">{copy.useHeading}</h2>
                <p>{template.use}</p>
                <h2>{copy.limitationHeading}</h2>
                <p>{template.limitation}</p>
              </section>
            </>
          ) : (
            <section className="template-grid" aria-label={copy.heading}>
              {catalogNumbers.map((candidate) => {
                const detail = publicTemplateNumbers.find(
                  (number) => number === candidate,
                )
                const item = detail ? copy.templates[detail] : undefined
                const label = item?.name ?? `${copy.templateLabel} ${candidate}`
                return (
                  <article key={candidate} data-template-number={candidate}>
                    <CatalogThumbnail
                      base={base}
                      language={language}
                      number={candidate}
                      sizes="(max-width: 660px) 86vw, (max-width: 960px) 43vw, 340px"
                      alt={
                        item?.imageAlt ?? `${copy.previewHeading} · ${label}`
                      }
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
                      {detail && (
                        <a
                          href={publicPagePath(
                            base,
                            language,
                            `templates/${detail}/`,
                          )}
                          aria-label={`${copy.detail}: ${label}`}
                        >
                          {copy.detail}
                        </a>
                      )}
                    </div>
                  </article>
                )
              })}
            </section>
          )}
          <section className="export-section" aria-labelledby="export-heading">
            <p>{copy.availability}</p>
            <h2 id="export-heading">{common.exportHeading}</h2>
            <p>{common.exportNote}</p>
            <p>{copy.applyNote}</p>
            <a className="builder-link" href={builderPath(base, number)}>
              {number ? copy.useTemplate : common.builder}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </section>
        </main>
        <PublicFooter base={base} language={language} />
      </body>
    </html>
  )
}
