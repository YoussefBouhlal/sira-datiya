// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../i18n/react'
import { TemplateThumbnail } from './TemplateThumbnail'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each(['en', 'fr', 'ar'] as const)(
  'loads a responsive local %s image without PDF rendering',
  (language) => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        callback: (entries: { isIntersecting: boolean }[]) => void
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {
          this.callback = callback
        }
        observe() {
          this.callback([{ isIntersecting: true }])
        }
        disconnect() {}
      },
    )
    const { container, rerender } = render(
      <LanguageProvider language={language}>
        <TemplateThumbnail
          template={{ id: 'classic', name: '001', typography: 'serif' }}
        />
      </LanguageProvider>,
    )
    const image = container.querySelector('img')!
    expect(image.getAttribute('src')).toContain(
      `/builder-thumbnails/${language}-001-640.webp`,
    )
    expect(image.getAttribute('srcset')).toContain('1100.webp 1100w')
    expect(image).toHaveAttribute('alt', '')
    fireEvent.load(image)
    expect(container.querySelector('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'false',
    )
    expect(container.querySelector('canvas')).toBeNull()
    fireEvent.error(image)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('.thumbnail-placeholder')).not.toBeNull()
    rerender(
      <LanguageProvider language={language}>
        <TemplateThumbnail
          template={{ id: 'modern', name: '002', typography: 'sans' }}
          compact
        />
      </LanguageProvider>,
    )
    expect(container.querySelector('img')).toHaveAttribute('sizes', '76px')
    expect(container.querySelector('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'true',
    )
  },
)
