import { ChevronDown } from 'lucide-react'
import type { MouseEventHandler, ReactNode } from 'react'

export function SiteHeader({
  base = import.meta.env.BASE_URL,
  homeHref,
  homeLabel,
  onHomeClick,
  children,
}: {
  base?: string
  homeHref: string
  homeLabel?: string
  onHomeClick?: MouseEventHandler<HTMLAnchorElement>
  children: ReactNode
}) {
  return (
    <header className="app-header">
      <a
        className="brand"
        href={homeHref}
        aria-label={homeLabel}
        onClick={onHomeClick}
      >
        <img
          className="brand-symbol"
          src={`${base}images/siravuno-icon.webp`}
          width={32}
          height={32}
          alt=""
        />
        <bdi>Siravuno</bdi>
      </a>
      <div className="header-actions">{children}</div>
    </header>
  )
}

const headerLanguages = ['en', 'fr', 'ar'] as const
type HeaderLanguage = (typeof headerLanguages)[number]
const languageNames = { en: 'English', fr: 'Français', ar: 'العربية' }

function closeLanguageDropdown(menu: HTMLDetailsElement) {
  menu.open = false
  menu.querySelector('summary')?.focus()
}

export function LanguageDropdown({
  label,
  language,
  hrefFor,
  onSelect,
  hidden,
}: {
  label: string
  language?: HeaderLanguage
  hidden?: boolean
} & (
  | { hrefFor: (language: HeaderLanguage) => string; onSelect?: never }
  | { onSelect?: (language: HeaderLanguage) => void; hrefFor?: never }
)) {
  const Options = hrefFor ? 'nav' : 'div'

  return (
    <details
      className="language-control"
      hidden={hidden}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.preventDefault()
          event.stopPropagation()
          closeLanguageDropdown(event.currentTarget)
        }
      }}
    >
      <summary className="language-trigger">
        {language ? (
          <>
            <span className="header-visually-hidden">{label}: </span>
            <span lang={language}>{languageNames[language]}</span>
          </>
        ) : (
          label
        )}
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <Options
        className="language-options"
        role={hrefFor ? undefined : 'group'}
        aria-label={label}
      >
        {headerLanguages.map((alternative) =>
          hrefFor ? (
            <a
              key={alternative}
              href={hrefFor(alternative)}
              lang={alternative}
              hrefLang={alternative}
              aria-current={alternative === language ? 'page' : undefined}
            >
              <bdi>{languageNames[alternative]}</bdi>
            </a>
          ) : (
            <button
              key={alternative}
              type="button"
              lang={alternative}
              aria-current={alternative === language ? true : undefined}
              onClick={(event) => {
                const menu = event.currentTarget.closest('details')
                if (menu) closeLanguageDropdown(menu)
                if (alternative !== language) onSelect?.(alternative)
              }}
            >
              <bdi>{languageNames[alternative]}</bdi>
            </button>
          ),
        )}
      </Options>
    </details>
  )
}
