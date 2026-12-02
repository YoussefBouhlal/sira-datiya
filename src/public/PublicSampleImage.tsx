import { previewFilename, type PublicLanguage } from './content.ts'
import type { PublicTemplateNumber } from './template-content.ts'

const sizes = {
  overview: '(max-width: 640px) 270px, 290px',
  help: '(max-width: 400px) calc(100vw - 76px), 290px',
  detail:
    '(max-width: 640px) 270px, (max-width: 660px) calc(100vw - 40px), 620px',
  gallery:
    '(max-width: 456px) calc(100vw - 74px), (max-width: 640px) 382px, (max-width: 1116px) calc(33.333vw - 71.333px), 301px',
}

export function PublicSampleImage({
  base,
  language,
  number = '001',
  alt,
  placement,
}: {
  base: string
  language: PublicLanguage
  number?: PublicTemplateNumber
  alt: string
  placement: keyof typeof sizes
}) {
  const stem = `${base}public-preview/${previewFilename(language, number).slice(0, -4)}`
  const secondary =
    placement === 'help' || (placement === 'gallery' && number !== '001')
  return (
    <picture>
      <source
        type="image/webp"
        srcSet={[480, 900, 1240]
          .map((width) => `${stem}-${width}.webp ${width}w`)
          .join(', ')}
        sizes={sizes[placement]}
      />
      <img
        src={`${stem}-900.webp`}
        width="900"
        height="1273"
        alt={alt}
        loading={secondary ? 'lazy' : 'eager'}
        fetchPriority={secondary ? undefined : 'high'}
        decoding="async"
      />
    </picture>
  )
}
