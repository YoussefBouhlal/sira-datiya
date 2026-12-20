// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { StrictMode, type ReactNode } from 'react'
import { createDocument, createEmptyCv } from '../domain/cv/defaults'
import { createExampleCv } from '../domain/cv/example'
import type { CvData } from '../domain/cv/types'
import { translate } from '../i18n/messages'
import { LANGUAGE_PREFERENCE_KEY, STORAGE_KEY } from '../lib/storage/cv-storage'
import App from './App'

const builderTitles = {
  en: 'Siravuno | CV Builder',
  fr: 'Siravuno | Créateur de CV',
  ar: 'Siravuno | منشئ السير الذاتية',
}

vi.mock('../features/pdf-export', () => ({
  default: ({
    cv,
    actions,
    trailingActions,
  }: {
    cv: CvData
    actions: ReactNode
    trailingActions: ReactNode
  }) => (
    <>
      {actions}
      {trailingActions}
      <p>{cv.personal.fullName || 'Empty CV preview'}</p>
    </>
  ),
}))

vi.mock('../features/template-picker/TemplateThumbnail', () => ({
  TemplateThumbnail: () => <span>Fictional template thumbnail</span>,
}))

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

function workspace() {
  return within(screen.getByRole('main'))
}

it('switches the document language from the header dropdown without leaving the Builder', () => {
  const document = createDocument('modern', 'en')
  document.cv.personal.fullName = 'Alex Example'
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, ...document }))
  window.history.replaceState(null, '', '/builder/')
  render(<App />)

  const header = within(screen.getByRole('banner'))
  const menu = header
    .getByText('English', { selector: 'summary span' })
    .closest('details')!
  menu.open = true
  fireEvent.click(header.getByRole('button', { name: 'Français' }))

  const trigger = header
    .getByText('Français', { selector: 'summary span' })
    .closest('summary')
  expect(menu.open).toBe(false)
  expect(trigger).toHaveFocus()
  expect(screen.getByLabelText('Nom complet')).toHaveValue('Alex Example')
  expect(window.location.pathname).toBe('/builder/')
})

it('applies public entry after explicit language choice and skips template selection in StrictMode', () => {
  window.history.replaceState(null, '', '/?template=003')
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  expect(
    screen.getByRole('heading', { name: 'Choose your language' }),
  ).toHaveFocus()
  expect(window.location.search).toBe('?template=003')
  fireEvent.click(workspace().getByRole('button', { name: 'English' }))
  expect(
    screen.getByRole('heading', { name: 'Personal details' }),
  ).toHaveFocus()
  expect(screen.getByLabelText('Full name')).toHaveValue('')
  expect(
    screen.queryByRole('heading', { name: 'Choose a template' }),
  ).not.toBeInTheDocument()
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(saved.appearance.templateId).toBe('sidebar')
  expect(saved.cv).toEqual(createEmptyCv())
  expect(window.location.search).toBe('')
})

it('opens an appearance-only draft directly without another language or template choice', () => {
  const document = createDocument('modern', 'fr')
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, ...document }))
  window.history.replaceState(null, '', '/?template=005')
  render(<App />)
  expect(
    screen.getByText('Français', { selector: 'summary span' }),
  ).toBeVisible()
  expect(screen.getByLabelText(translate('fr', 'Full name'))).toHaveValue('')
  expect(
    screen.queryByRole('heading', { name: 'Choisir un modèle' }),
  ).not.toBeInTheDocument()
})

it('announces unavailable public templates without skipping normal first-visit entry', () => {
  window.history.replaceState(null, '', '/?template=999')
  render(<App />)
  expect(
    screen.getByText(
      'Template unavailable. Choose another template in the builder.',
    ),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: 'Choose your language' }),
  ).toBeInTheDocument()
})

it('keeps the initial public-entry language screen full-width without editor navigation', () => {
  window.history.replaceState(null, '', '/?template=001')
  const { container } = render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  expect(container.querySelector('.app-shell')).toHaveClass(
    'is-choosing-template',
  )
  expect(
    screen.getByRole('heading', { name: 'Choose your language' }),
  ).toHaveFocus()
})

it('keeps document actions in the preview after first-visit setup', async () => {
  render(<App />)
  expect(
    within(screen.getByRole('main')).getByRole('link', {
      name: 'Browse templates',
    }),
  ).toBeVisible()
  expect(screen.queryByLabelText('Document actions')).not.toBeInTheDocument()
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

  fireEvent.click(workspace().getByRole('button', { name: 'English' }))
  fireEvent.click(screen.getByRole('button', { name: 'Use this template' }))
  const header = within(screen.getByRole('banner'))
  expect(
    header.getByText('English', { selector: 'summary span' }),
  ).toBeVisible()
  expect(header.queryByLabelText('Document actions')).not.toBeInTheDocument()
  const preview = within(
    screen.getByRole('region', { name: 'Document preview' }),
  )
  const trigger = await preview.findByLabelText('Document actions')
  expect(preview.getByRole('status')).toBeInTheDocument()
  expect(preview.getByRole('button', { name: 'Load example' })).toBeVisible()
  const menu = trigger.closest('details')!
  expect(menu).not.toHaveAttribute('open')
  fireEvent.click(trigger)
  expect(menu).toHaveAttribute('open')
  const popup = within(menu)
  expect(popup.getByRole('button', { name: 'Download backup' })).toBeVisible()
  expect(popup.getByRole('button', { name: 'Restore backup' })).toBeVisible()
  expect(popup.getByRole('button', { name: 'Start over' })).toBeVisible()
  expect(popup.queryAllByRole('link')).toHaveLength(0)
})

it.each(['en', 'fr', 'ar'] as const)(
  'introduces the product and links to the %s gallery without choosing a document language',
  (language) => {
    const preferredLanguages = vi
      .spyOn(navigator, 'languages', 'get')
      .mockReturnValue([language])
    try {
      render(<App />)
      expect(window.document.title).toBe(builderTitles[language])
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: translate(language, 'Siravuno CV Builder'),
        }),
      ).toBeVisible()
      expect(
        screen.getByText(
          translate(
            language,
            'Create a CV in English, French, or Arabic. Choose a template and download a PDF. No account required.',
          ),
        ),
      ).toBeVisible()
      expect(
        screen.getByRole('heading', {
          level: 2,
          name: translate(language, 'Choose your language'),
        }),
      ).toHaveFocus()
      const gallery = screen.getByRole('link', {
        name: translate(language, 'Browse templates'),
      })
      expect(gallery).toHaveAttribute(
        'href',
        `${import.meta.env.BASE_URL}${language === 'en' ? '' : `${language}/`}templates/`,
      )
      gallery.addEventListener('click', (event) => event.preventDefault(), {
        once: true,
      })
      fireEvent.click(gallery)
      window.dispatchEvent(new Event('pagehide'))
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBeNull()
      expect(workspace().getByRole('button', { name: 'English' })).toBeVisible()
      expect(
        workspace().getByRole('button', { name: 'Français' }),
      ).toBeVisible()
      expect(workspace().getByRole('button', { name: 'العربية' })).toBeVisible()
    } finally {
      preferredLanguages.mockRestore()
    }
  },
)

it.each(['Siravuno home', 'Privacy and analytics'])(
  'cancels %s navigation when the saved draft is unreadable',
  (name) => {
    localStorage.setItem(STORAGE_KEY, '{"version":99}')
    render(<App />)
    if (name === 'Privacy and analytics')
      fireEvent.click(screen.getByRole('button', { name: 'CV storage' }))
    const link = screen.getByRole('link', { name })
    expect(fireEvent.click(link)).toBe(false)
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Download a JSON backup before leaving this page.',
    )
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":99}')
  },
)

it('asks first-time visitors for a language before templates and remembers the choice', () => {
  const { unmount } = render(<App />)
  expect(
    screen.getByRole('heading', { name: 'Choose your language' }),
  ).toHaveFocus()
  expect(workspace().getByRole('button', { name: 'English' })).toHaveAttribute(
    'lang',
    'en',
  )
  expect(workspace().getByRole('button', { name: 'Français' })).toHaveAttribute(
    'lang',
    'fr',
  )
  expect(workspace().getByRole('button', { name: 'العربية' })).toHaveAttribute(
    'lang',
    'ar',
  )
  expect(
    screen.queryByRole('heading', { name: 'Choose a template' }),
  ).not.toBeInTheDocument()
  fireEvent.click(workspace().getByRole('button', { name: 'Français' }))
  expect(
    screen.getByRole('heading', { name: 'Choisir un modèle' }),
  ).toHaveFocus()
  expect(
    screen.getByText('Français', { selector: 'summary span' }),
  ).toBeVisible()
  unmount()
  render(<App />)
  expect(
    screen.getByRole('heading', { name: 'Choisir un modèle' }),
  ).toBeInTheDocument()
  expect(
    workspace().queryByRole('button', { name: 'Français' }),
  ).not.toBeInTheDocument()
})

it('opens empty CVs with samples and applies appearance without inserting sample content', async () => {
  render(<App />)
  fireEvent.click(workspace().getByRole('button', { name: 'English' }))
  expect(
    screen.getByRole('heading', { name: 'Choose a template' }),
  ).toHaveFocus()
  expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('group', { name: 'Workspace view' }),
  ).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Inspect 001' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(
    screen.queryByText(createExampleCv().personal.fullName),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Inspect 001' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument()
  window.dispatchEvent(new Event('pagehide'))
  expect(
    JSON.parse(localStorage.getItem(STORAGE_KEY)!).appearance.templateId,
  ).toBe('modern')
  fireEvent.click(screen.getByRole('button', { name: 'Use this template' }))
  expect(
    screen.getByRole('heading', { name: 'Personal details' }),
  ).toHaveFocus()
  expect(screen.getByLabelText('Full name', { exact: true })).toHaveValue('')
  window.dispatchEvent(new Event('pagehide'))
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(saved.cv).toEqual(createEmptyCv())
  expect(saved.appearance.templateId).toBe('classic')
})

it.each([
  ['English', 'en', 'Choose a template', 'ltr', 'Inspect'],
  ['Français', 'fr', 'Choisir un modèle', 'ltr', 'Examiner'],
  ['العربية', 'ar', 'اختر قالبًا', 'rtl', 'معاينة'],
] as const)(
  'opens translated templates after choosing %s',
  (label, language, heading, direction, inspect) => {
    render(<App />)
    fireEvent.click(workspace().getByRole('button', { name: label }))
    expect(screen.getByRole('heading', { name: heading })).toHaveFocus()
    expect(window.document.documentElement).toHaveAttribute('lang', language)
    expect(window.document.documentElement).toHaveAttribute('dir', direction)
    expect(window.document.title).toBe(builderTitles[language])
    for (const number of ['001', '002', '003', '004', '005', '006', '007']) {
      expect(
        screen.getByRole('button', { name: `${inspect} ${number}` }),
      ).not.toHaveTextContent(number)
    }
    expect(
      screen.getByRole('button', { name: `${inspect} 002` }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
)

it('reopens the gallery for appearance-only drafts and preserves their selection', () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 2, ...createDocument('classic') }),
  )
  render(<App />)
  expect(
    screen.getByRole('heading', { name: 'Choose a template' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Inspect 001' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Use this template' }))
  expect(screen.getByLabelText('Full name', { exact: true })).toHaveValue('')
})

it('opens returning content directly in the editor', () => {
  const document = createDocument('classic')
  document.cv.summary = 'A returning draft with no name yet.'
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, ...document }))
  render(<App />)
  expect(
    screen.queryByRole('heading', { name: 'Choose a template' }),
  ).not.toBeInTheDocument()
  expect(
    screen.getByLabelText('Full name', { exact: true }),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Siravuno CV Builder' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('link', { name: 'Browse templates' }),
  ).not.toBeInTheDocument()
})

it.each(['en', 'fr', 'ar'] as const)(
  'uses the saved %s document language for the title without exposing CV content',
  (language) => {
    const preferredLanguages = vi
      .spyOn(navigator, 'languages', 'get')
      .mockReturnValue(['en'])
    const document = createDocument('classic', language)
    document.cv.personal.fullName = 'Fictional Private Name'
    document.cv.summary = 'Private draft summary.'
    const saved = JSON.stringify({ version: 2, ...document })
    localStorage.setItem(STORAGE_KEY, saved)
    try {
      render(<App />)
      expect(window.document.title).toBe(builderTitles[language])
      expect(
        screen.getByLabelText(translate(language, 'Full name'), {
          exact: true,
        }),
      ).toHaveValue(document.cv.personal.fullName)
      expect(localStorage.getItem(STORAGE_KEY)).toBe(saved)
    } finally {
      preferredLanguages.mockRestore()
    }
  },
)

it('keeps unreadable storage in the editor recovery flow without overwriting it', () => {
  localStorage.setItem(STORAGE_KEY, '{unreadable')
  render(<App />)
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Choose a template' }),
  ).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Full name', { exact: true }), {
    target: { value: 'Local draft' },
  })
  window.dispatchEvent(new Event('pagehide'))
  expect(localStorage.getItem(STORAGE_KEY)).toBe('{unreadable')
})

it('switches the whole interface without changing content and keeps language on reset', () => {
  const document = createDocument('classic')
  document.cv.personal.fullName = 'ليلى Example'
  document.cv.summary = 'Keep exactly this text.'
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, ...document }))
  render(<App />)
  const header = within(screen.getByRole('banner'))
  const menu = header
    .getByText('English', { selector: 'summary span' })
    .closest('details')!
  menu.open = true
  fireEvent.click(header.getByRole('button', { name: 'Français' }))
  expect(screen.getByLabelText('Nom complet', { exact: true })).toHaveValue(
    'ليلى Example',
  )
  expect(window.document.documentElement).toHaveAttribute('lang', 'fr')
  expect(window.document.title).toBe(builderTitles.fr)
  menu.open = true
  fireEvent.click(header.getByRole('button', { name: 'العربية' }))
  expect(screen.getByLabelText('الاسم الكامل', { exact: true })).toHaveValue(
    'ليلى Example',
  )
  expect(window.document.documentElement).toHaveAttribute('dir', 'rtl')
  expect(window.document.title).toBe(builderTitles.ar)
  window.dispatchEvent(new Event('pagehide'))
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(saved.cv).toEqual(document.cv)
  expect(saved.appearance.language).toBe('ar')
  fireEvent.click(screen.getByLabelText('إجراءات المستند'))
  fireEvent.click(screen.getByRole('button', { name: 'البدء من جديد' }))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'البدء من جديد',
    }),
  )
  expect(
    screen.getByRole('heading', { name: 'اختر قالبًا' }),
  ).toBeInTheDocument()
  expect(
    header.getByText('العربية', { selector: 'summary span' }),
  ).toBeVisible()
})
