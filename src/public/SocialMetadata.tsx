import {
  overviewCopy,
  previewFilename,
  type PublicLanguage,
} from './content.ts'
import { galleryCopy, type PublicTemplateNumber } from './template-content.ts'
import { publicPagePath } from './paths.ts'

export function SocialMetadata({
  base,
  language,
  title,
  description,
  path = '',
  number,
}: {
  base: string
  language: PublicLanguage
  title: string
  description: string
  path?: string
  number?: PublicTemplateNumber
}) {
  const image = `https://siravuno.com${base}public-preview/${previewFilename(language, number)}`
  const imageAlt = number
    ? galleryCopy[language].templates[number].imageAlt
    : overviewCopy[language].imageAlt
  return (
    <>
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Siravuno" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta
        property="og:url"
        content={`https://siravuno.com${publicPagePath(base, language, path)}`}
      />
      <meta property="og:image" content={image} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="900" />
      <meta property="og:image:height" content="1273" />
      <meta property="og:image:alt" content={imageAlt} />
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={imageAlt} />
    </>
  )
}
