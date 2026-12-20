import {
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  FileText,
  LoaderCircle,
} from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import type { Appearance, CvData } from '../../domain/cv/types'
import { proficiencyLevels } from '../../domain/cv/defaults'
import { contactLabelKeys } from '../../domain/cv/schema'
import { documentFilename, downloadBlob } from '../../lib/download'
import {
  resolveContactLabel,
  resolveSectionHeading,
  type TemplateDefinition,
} from '../../templates/types'
import { usePdfDocument } from './use-pdf-document'
import { useTranslation } from '../../i18n/context'

const PdfCanvas = lazy(() =>
  import('./PdfCanvas').then(({ PdfCanvas }) => ({ default: PdfCanvas })),
)

export function PdfWorkspace({
  cv,
  appearance,
  template,
  downloadable = true,
  actions,
  trailingActions,
}: {
  cv: CvData
  appearance: Appearance
  template: TemplateDefinition
  downloadable?: boolean
  actions?: ReactNode
  trailingActions?: ReactNode
}) {
  const { t } = useTranslation()
  const heading = (
    key: keyof NonNullable<CvData['headings']>,
    visible: boolean,
  ) =>
    visible && template.headings?.[key] ? (
      <h3>
        {resolveSectionHeading(
          cv.headings,
          template.headings,
          key,
          appearance.language,
        )}
      </h3>
    ) : null
  const { blob, loading, error } = usePdfDocument(cv, appearance, template)
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const currentPage = Math.min(page, pageCount)
  const canDownload = Boolean(
    blob && !loading && !error && cv.personal.fullName.trim(),
  )
  return (
    <>
      <div className="preview-toolbar">
        {(actions || downloadable || trailingActions) && (
          <div className="preview-actions">
            {actions}
            {(downloadable || trailingActions) && (
              <div className="preview-export-actions">
                {downloadable && (
                  <button
                    type="button"
                    className="button button-primary button-compact"
                    disabled={!canDownload}
                    title={t(
                      !cv.personal.fullName.trim()
                        ? 'Add your name to download'
                        : 'Download PDF',
                    )}
                    onClick={() => {
                      if (blob)
                        downloadBlob(
                          blob,
                          documentFilename(cv.personal.fullName, 'pdf'),
                        )
                    }}
                  >
                    {loading ? (
                      <LoaderCircle size={16} className="spin" />
                    ) : (
                      <ArrowDownToLine size={16} />
                    )}
                    <span>{t('Download PDF')}</span>
                  </button>
                )}
                {trailingActions}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="preview-stage">
        <div
          className={`pdf-paper ${loading ? 'is-updating' : ''}`}
          style={{
            aspectRatio:
              appearance.pageSize === 'A4' ? '210 / 297' : '8.5 / 11',
          }}
          aria-busy={loading}
        >
          {blob ? (
            <Suspense
              fallback={
                <div className="preview-placeholder">
                  <FileText size={32} strokeWidth={1} />
                  <span>{t('Loading preview...')}</span>
                </div>
              }
            >
              <PdfCanvas
                blob={blob}
                page={currentPage}
                onPageCount={setPageCount}
              />
            </Suspense>
          ) : (
            <div className="preview-placeholder">
              <FileText size={32} strokeWidth={1} />
              <span>{t('Preparing your document')}</span>
            </div>
          )}
        </div>
        <div
          className={error || loading ? 'preview-status' : 'sr-only'}
          role="status"
        >
          {t(error) || (loading ? t('Updating preview...') : '')}
        </div>
        <div className="preview-pagination">
          <button
            type="button"
            className="icon-button"
            aria-label={t('Previous preview page')}
            title={t('Previous page')}
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <span>
            {t('Page {page} of {total}', {
              page: currentPage,
              total: pageCount,
            })}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label={t('Next preview page')}
            title={t('Next page')}
            disabled={currentPage >= pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <section className="sr-only" aria-label={t('CV preview text')}>
        <h2>{cv.personal.fullName || t('Your name')}</h2>
        {heading(
          'details',
          [
            cv.personal.location,
            cv.personal.email,
            cv.personal.phone,
            cv.personal.website,
            cv.personal.linkedin,
          ].some((value) => Boolean(value.trim())),
        )}
        {Object.entries(cv.personal)
          .filter(([key]) => key === 'jobTitle')
          .map(([key, value]) =>
            typeof value === 'string' ? <p key={key}>{value}</p> : null,
          )}
        {contactLabelKeys.map((key) =>
          cv.personal[key].trim() ? (
            <p key={key}>
              {template.contactLabels?.[key] &&
                `${resolveContactLabel(cv.contactLabels, template.contactLabels, key, appearance.language)}: `}
              {cv.personal[key]}
            </p>
          ) : null,
        )}
        {heading('summary', Boolean(cv.summary.trim()))}
        <p>{cv.summary}</p>
        {heading(
          'experience',
          cv.experience.some((entry) =>
            Boolean(entry.role || entry.employer || entry.description),
          ),
        )}
        {cv.experience.map((entry) => (
          <p key={entry.id}>
            {[
              entry.role,
              entry.employer,
              entry.location,
              entry.startDate,
              entry.current ? t('Present') : entry.endDate,
              entry.description,
            ]
              .filter(Boolean)
              .join('. ')}
          </p>
        ))}
        {heading(
          'education',
          cv.education.some((entry) =>
            Boolean(entry.degree || entry.school || entry.description),
          ),
        )}
        {cv.education.map((entry) => (
          <p key={entry.id}>
            {[
              entry.degree,
              entry.school,
              entry.startDate,
              entry.endDate,
              entry.description,
            ]
              .filter(Boolean)
              .join('. ')}
          </p>
        ))}
        {cv.personal.portrait && (
          <img
            src={cv.personal.portrait}
            alt={t('{name} portrait', {
              name: cv.personal.fullName || t('CV owner'),
            })}
            width={64}
            height={64}
          />
        )}
        {heading(
          'skills',
          cv.skills.some((skill) => Boolean(skill.name.trim())),
        )}
        <p>
          {cv.skills
            .map((skill) =>
              skill.level === null
                ? skill.name
                : `${skill.name}: ${t(proficiencyLevels[skill.level - 1]!)}`,
            )
            .join(', ')}
        </p>
        {heading(
          'additionalInformation',
          [...cv.languages, ...cv.certifications].some((value) =>
            Boolean(value.trim()),
          ),
        )}
        {heading(
          'languages',
          cv.languages.some((value) => Boolean(value.trim())),
        )}
        <p>{cv.languages.join(', ')}</p>
        {heading(
          'certifications',
          cv.certifications.some((value) => Boolean(value.trim())),
        )}
        <p>{cv.certifications.join(', ')}</p>
        {heading(
          'projects',
          cv.projects.some((entry) =>
            Boolean(entry.name || entry.url || entry.description),
          ),
        )}
        {cv.projects.map((entry) => (
          <p key={entry.id}>
            {entry.name}. {entry.url}. {entry.description}
          </p>
        ))}
        {heading(
          'references',
          cv.references.some((entry) =>
            [
              entry.name,
              entry.jobTitle,
              entry.organization,
              entry.email,
              entry.phone,
            ].some((value) => Boolean(value.trim())),
          ),
        )}
        {cv.references.map((entry) => (
          <p key={entry.id}>
            {[
              entry.name,
              entry.jobTitle,
              entry.organization,
              entry.email,
              entry.phone,
            ]
              .filter(Boolean)
              .join('. ')}
          </p>
        ))}
      </section>
    </>
  )
}
