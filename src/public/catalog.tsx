import type { PublicLanguage } from './content.ts'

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
