import { FileText, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { TemplateOption } from '../../templates/types'
import { useTranslation } from '../../i18n/context'

export function TemplateThumbnail({
  template,
  compact = false,
}: {
  template: TemplateOption
  compact?: boolean
}) {
  const { language } = useTranslation()
  return (
    <ThumbnailImage
      key={`${language}-${template.name}`}
      name={template.name}
      language={language}
      compact={compact}
    />
  )
}

function ThumbnailImage({
  name,
  language,
  compact,
}: {
  name: string
  language: string
  compact: boolean
}) {
  const { t } = useTranslation()
  const container = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  )
  const prefix = `${import.meta.env.BASE_URL}builder-thumbnails/${language}-${name}`

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '150px' },
    )
    if (container.current) observer.observe(container.current)
    return () => observer.disconnect()
  }, [])

  return (
    <span
      ref={container}
      className="template-thumbnail"
      aria-busy={status === 'loading'}
    >
      {visible && status !== 'failed' && (
        <img
          src={`${prefix}-640.webp`}
          srcSet={`${prefix}-640.webp 640w, ${prefix}-1100.webp 1100w`}
          sizes={
            compact
              ? '76px'
              : '(max-width: 699px) calc((100vw - 48px) / 2), (max-width: 1199px) calc((100vw - 96px) / 2), 360px'
          }
          width={640}
          height={905}
          alt=""
          decoding="async"
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('failed')}
        />
      )}
      {status !== 'ready' && (
        <span className="thumbnail-placeholder">
          {status === 'failed' ? (
            <FileText size={22} />
          ) : (
            <LoaderCircle size={18} className="spin" />
          )}
          <span>
            {t(status === 'failed' ? 'Preview unavailable' : 'Loading')}
          </span>
        </span>
      )}
    </span>
  )
}
