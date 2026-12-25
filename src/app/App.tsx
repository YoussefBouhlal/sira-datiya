import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Eye,
  LoaderCircle,
  LockKeyhole,
  PencilLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LanguageDropdown, SiteHeader } from '../components/SiteHeader'
import { createExampleCv } from '../domain/cv/example'
import { selectTemplateAppearance } from '../domain/cv/defaults'
import type { CvData, CvDocument } from '../domain/cv/types'
import {
  CvEditor,
  StepNavigation,
  editorSteps,
  type EditorStep,
} from '../features/cv-editor'
import PdfWorkspace from '../features/pdf-export'
import {
  TemplatePicker,
  TemplateStart,
  TemplateThumbnail,
} from '../features/template-picker'
import { publicPagePath } from '../public/paths'
import { templateRegistry } from '../templates/registry'
import type { TemplateOption } from '../templates/types'
import { DocumentActions } from './DocumentActions'
import { useCvDocument } from './use-cv-document'
import { LanguageProvider } from '../i18n/react'
import { translate } from '../i18n/messages'

type Confirmation =
  { kind: 'example' | 'reset' } | { kind: 'restore'; document: CvDocument }

function hasCvContent(cv: CvData) {
  return Boolean(
    Object.values(cv.personal).some(Boolean) ||
    cv.summary ||
    cv.experience.length ||
    cv.education.length ||
    cv.skills.length ||
    cv.languages.length ||
    cv.certifications.length ||
    cv.projects.length ||
    cv.references.length,
  )
}

export default function App() {
  const {
    document,
    update,
    replace,
    reset,
    saveStatus,
    message,
    blocked,
    choosingLanguage,
    chooseLanguage,
    saveBeforeNavigation,
    enteredWithTemplate,
    templateUnavailable,
  } = useCvDocument()
  const language = document.appearance.language
  const t = (text: string) => translate(language, text)
  useEffect(() => {
    window.document.documentElement.lang = language
    window.document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    window.document.title = `Siravuno | ${translate(language, 'CV Builder')}`
  }, [language])
  const [step, setStep] = useState<EditorStep>('personal')
  const [view, setView] = useState<'edit' | 'preview'>('edit')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const stepIndex = editorSteps.findIndex((item) => item.id === step)
  const currentStep = editorSteps[stepIndex]!
  const template = templateRegistry.resolve(document.appearance.templateId)
  const hasContent = hasCvContent(document.cv)
  const [choosingTemplate, setChoosingTemplate] = useState(
    !hasContent && !blocked && !enteredWithTemplate,
  )

  useEffect(() => {
    if (view === 'edit') heading.current?.focus({ preventScroll: true })
  }, [step, choosingTemplate, choosingLanguage, view])

  function chooseStep(next: EditorStep) {
    setChoosingTemplate(false)
    setStep(next)
    setView('edit')
  }

  function loadExample() {
    replace({ ...document, cv: createExampleCv(language) })
    chooseStep('personal')
  }

  function confirmAction() {
    if (confirmation?.kind === 'reset') {
      if (reset()) {
        chooseStep('personal')
        setChoosingTemplate(true)
      }
    } else if (confirmation?.kind === 'example') {
      loadExample()
    } else if (confirmation?.kind === 'restore') {
      replace(confirmation.document)
      chooseStep('personal')
      setChoosingTemplate(!hasCvContent(confirmation.document.cv))
    }
    setConfirmation(null)
  }

  function renderThumbnail(option: TemplateOption, compact = false) {
    return <TemplateThumbnail template={option} compact={compact} />
  }

  const previewActions = (
    <>
      <span
        className={`save-status ${saveStatus === 'error' ? 'has-error' : ''}`}
        role="status"
      >
        {saveStatus === 'saved' ? (
          <Check size={14} aria-hidden="true" />
        ) : saveStatus === 'saving' ? (
          <LoaderCircle size={14} className="spin" aria-hidden="true" />
        ) : (
          <CircleHelp size={14} aria-hidden="true" />
        )}
        <span>
          {t(
            saveStatus === 'saved'
              ? 'Saved'
              : saveStatus === 'saving'
                ? 'Saving...'
                : 'Not saved',
          )}
        </span>
      </span>
      <button
        type="button"
        className="button button-quiet example-button"
        aria-label={t('Load example')}
        title={t('Load example')}
        onClick={() => {
          if (hasContent || blocked) setConfirmation({ kind: 'example' })
          else loadExample()
        }}
      >
        <Sparkles size={15} aria-hidden="true" />
        <span className="example-label">{t('Load example')}</span>
      </button>
    </>
  )

  return (
    <LanguageProvider language={language}>
      <div
        className={`app-shell view-${view}${choosingTemplate || choosingLanguage ? ' is-choosing-template' : ''}`}
      >
        <a className="skip-link" href="#editor-heading">
          {t(
            choosingLanguage
              ? 'Skip to languages'
              : choosingTemplate
                ? 'Skip to templates'
                : 'Skip to editor',
          )}
        </a>
        <SiteHeader
          homeHref={import.meta.env.BASE_URL}
          homeLabel={t('Siravuno home')}
          onHomeClick={(event) => {
            if (!saveBeforeNavigation()) event.preventDefault()
          }}
        >
          <LanguageDropdown
            label={t('Language')}
            language={language}
            onSelect={(nextLanguage) =>
              update({
                ...document,
                appearance: { ...document.appearance, language: nextLanguage },
              })
            }
          />
        </SiteHeader>
        {!choosingTemplate && !choosingLanguage && (
          <aside className="sidebar">
            <StepNavigation
              step={step}
              cv={document.cv}
              onSelect={chooseStep}
            />
            <div className="sidebar-footer">
              <ShieldCheck size={21} strokeWidth={1.5} aria-hidden="true" />
              <strong>{t('Just you and your next chapter.')}</strong>
              <button
                type="button"
                className="privacy-button"
                onClick={() => setShowPrivacy(true)}
              >
                {t('CV storage')} <ArrowRight size={13} />
              </button>
              <div className="sidebar-footer-bottom">
                <span>{t('SIRAVUNO / CV BUILDER')}</span>
                <span className="tiny-dot" />
              </div>
            </div>
          </aside>
        )}
        <main className="workspace">
          {templateUnavailable && (
            <div className="storage-warning" role="status">
              <CircleHelp size={17} aria-hidden="true" />
              <span>
                {t(
                  'Template unavailable. Choose another template in the builder.',
                )}
              </span>
            </div>
          )}
          {message && (
            <div className="storage-warning" role="alert">
              <LockKeyhole size={17} />
              <span>{t(message)}</span>
            </div>
          )}
          {choosingLanguage ? (
            <section
              className="language-entry template-entry"
              aria-labelledby="editor-heading"
            >
              <div className="language-introduction">
                <h1>{t('Siravuno CV Builder')}</h1>
                <p>
                  {t(
                    'Create a CV in English, French, or Arabic. Choose a template and download a PDF. No account required.',
                  )}
                </p>
                <a
                  className="language-gallery-link"
                  href={publicPagePath(
                    import.meta.env.BASE_URL,
                    language,
                    'templates/',
                  )}
                  onClick={(event) => {
                    if (!saveBeforeNavigation()) event.preventDefault()
                  }}
                >
                  {t('Browse templates')}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
              <div className="section-heading">
                <h2 id="editor-heading" ref={heading} tabIndex={-1}>
                  {t('Choose your language')}
                </h2>
                <span className="section-rule" />
              </div>
              <div className="language-choices">
                {(
                  [
                    { language: 'en', label: 'English', flag: '🇬🇧' },
                    { language: 'fr', label: 'Français', flag: '🇫🇷' },
                    { language: 'ar', label: 'العربية', flag: '🇸🇦' },
                  ] as const
                ).map((option) => (
                  <button
                    type="button"
                    key={option.language}
                    className="language-choice"
                    lang={option.language}
                    dir={option.language === 'ar' ? 'rtl' : 'ltr'}
                    onClick={() => chooseLanguage(option.language)}
                  >
                    <span className="language-flag" aria-hidden="true">
                      {option.flag}
                    </span>
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : choosingTemplate ? (
            <section
              className="template-entry"
              aria-labelledby="editor-heading"
            >
              <div className="section-heading">
                <h1 id="editor-heading" ref={heading} tabIndex={-1}>
                  {t('Choose a template')}
                </h1>
                <span className="section-rule" />
              </div>
              <TemplateStart
                options={templateRegistry.templates}
                selectedId={template.id}
                onApply={(templateId) => {
                  update({
                    ...document,
                    appearance: selectTemplateAppearance(
                      document.appearance,
                      templateId,
                    ),
                  })
                  chooseStep('personal')
                  window.scrollTo({ top: 0 })
                }}
                renderThumbnail={renderThumbnail}
              />
            </section>
          ) : (
            <>
              <div
                className="mobile-view-switch"
                role="group"
                aria-label={t('Workspace view')}
              >
                <button
                  type="button"
                  aria-pressed={view === 'edit'}
                  onClick={() => setView('edit')}
                >
                  <PencilLine size={15} />
                  {t('Edit')}
                </button>
                <button
                  type="button"
                  aria-pressed={view === 'preview'}
                  onClick={() => setView('preview')}
                >
                  <Eye size={15} />
                  {t('Preview')}
                </button>
              </div>
              <div className="builder-grid">
                <section
                  className="editor-pane"
                  aria-labelledby="editor-heading"
                >
                  <div className="section-heading">
                    <span className="section-number">
                      {t('SECTION')} {String(stepIndex + 1).padStart(2, '0')}{' '}
                      <span>/ 06</span>
                    </span>
                    <h1 id="editor-heading" ref={heading} tabIndex={-1}>
                      {t(currentStep.label)}
                    </h1>
                    <span className="section-rule" />
                  </div>
                  <div className="editor-content" key={step}>
                    {step === 'design' ? (
                      <TemplatePicker
                        options={templateRegistry.templates}
                        appearance={document.appearance}
                        onChange={(appearance) =>
                          update({ ...document, appearance })
                        }
                        renderThumbnail={renderThumbnail}
                      />
                    ) : (
                      <CvEditor
                        step={step}
                        cv={document.cv}
                        onChange={(cv) => update({ ...document, cv })}
                        appearance={document.appearance}
                        template={template}
                        onAppearanceChange={(appearance) =>
                          update({ ...document, appearance })
                        }
                      />
                    )}
                  </div>
                  <footer className="editor-footer">
                    <button
                      type="button"
                      className="button button-back"
                      disabled={stepIndex === 0}
                      onClick={() => {
                        const previous = editorSteps[stepIndex - 1]
                        if (previous) chooseStep(previous.id)
                      }}
                    >
                      <ArrowLeft size={16} />
                      {t('Back')}
                    </button>
                    <span className="step-counter">
                      {stepIndex + 1} <span>/ {editorSteps.length}</span>
                    </span>
                    {stepIndex < editorSteps.length - 1 ? (
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => {
                          const next = editorSteps[stepIndex + 1]
                          if (next) chooseStep(next.id)
                        }}
                      >
                        {t('Continue')}
                        <ArrowRight size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => setView('preview')}
                      >
                        <Eye size={16} />
                        {t('Review CV')}
                      </button>
                    )}
                  </footer>
                </section>
                <section
                  className="preview-pane"
                  aria-label={t('Document preview')}
                  tabIndex={0}
                >
                  <PdfWorkspace
                    cv={document.cv}
                    appearance={document.appearance}
                    template={template}
                    actions={previewActions}
                    trailingActions={
                      <DocumentActions
                        document={document}
                        onRestore={(next) =>
                          setConfirmation({ kind: 'restore', document: next })
                        }
                        onReset={() => setConfirmation({ kind: 'reset' })}
                      />
                    }
                  />
                </section>
              </div>
            </>
          )}
        </main>
        {confirmation && (
          <ConfirmDialog
            title={t(
              confirmation.kind === 'reset'
                ? 'Start with a blank page?'
                : confirmation.kind === 'example'
                  ? 'Load the example CV?'
                  : 'Restore this backup?',
            )}
            confirmLabel={t(
              confirmation.kind === 'reset'
                ? 'Start over'
                : confirmation.kind === 'example'
                  ? 'Use example'
                  : 'Restore backup',
            )}
            onCancel={() => setConfirmation(null)}
            onConfirm={confirmAction}
          >
            <p>
              {t(
                'This will replace your current CV on this device. Download a JSON backup first to keep a copy.',
              )}
            </p>
          </ConfirmDialog>
        )}
        {showPrivacy && (
          <ConfirmDialog
            title={t('Your CV in this browser')}
            confirmLabel={t('Got it')}
            onCancel={() => setShowPrivacy(false)}
            onConfirm={() => setShowPrivacy(false)}
          >
            <p>
              {t(
                'Your CV is saved in this browser. No account is required, and fonts are bundled with the app.',
              )}
            </p>
            <p>
              {t(
                'Browser storage is not encrypted. Clearing site data or using private browsing can remove your CV. Download a JSON backup to keep a copy.',
              )}
            </p>
            <p>
              <a
                href={publicPagePath(
                  import.meta.env.BASE_URL,
                  language,
                  'privacy/',
                )}
                onClick={(event) => {
                  if (!saveBeforeNavigation()) event.preventDefault()
                }}
              >
                {t('Privacy and analytics')}
              </a>
            </p>
            <p>
              <a
                href={publicPagePath(
                  import.meta.env.BASE_URL,
                  language,
                  'terms/',
                )}
                onClick={(event) => {
                  if (!saveBeforeNavigation()) event.preventDefault()
                }}
              >
                {t('Terms of Service')}
              </a>
            </p>
          </ConfirmDialog>
        )}
      </div>
    </LanguageProvider>
  )
}
