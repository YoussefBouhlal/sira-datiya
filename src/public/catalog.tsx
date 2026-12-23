import { X } from 'lucide-react'
import type { PublicLanguage } from './content.ts'
import { builderPath } from './paths.ts'
import { galleryCopy } from './template-content.ts'

export function TemplatePreview({
  base,
  language,
}: {
  base: string
  language: PublicLanguage
}) {
  const copy = galleryCopy[language]
  return (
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
  )
}

export function CatalogThumbnail({
  base,
  language,
  number,
  sizes,
  alt,
}: {
  base: string
  language: PublicLanguage
  number: string
  sizes: string
  alt: string
}) {
  const prefix = `${base}builder-thumbnails/${language}-${number}`
  return (
    <img
      src={`${prefix}-640.webp`}
      srcSet={`${prefix}-640.webp 640w, ${prefix}-1100.webp 1100w`}
      sizes={sizes}
      width={640}
      height={905}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  )
}
