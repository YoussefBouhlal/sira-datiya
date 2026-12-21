import { ArrowRight } from 'lucide-react'
import { LanguageDropdown, SiteHeader } from '../components/SiteHeader.tsx'
import { overviewCopy, type PublicLanguage } from './content.ts'
import { builderPath, homepagePath } from './paths.ts'

export function PublicHeader({
  base,
  language,
  pathForLanguage,
}: {
  base: string
  language?: PublicLanguage
  pathForLanguage?: (alternative: PublicLanguage) => string
}) {
  const copy = overviewCopy[language ?? 'en']

  return (
    <SiteHeader base={base} homeHref={homepagePath(base, language ?? 'en')}>
      <LanguageDropdown
        label={copy.navigation}
        language={language}
        hrefFor={pathForLanguage}
        hidden={!pathForLanguage}
      />
      <a
        className="button button-primary button-compact"
        href={builderPath(base)}
      >
        {copy.builder} <ArrowRight size={16} aria-hidden="true" />
      </a>
    </SiteHeader>
  )
}
