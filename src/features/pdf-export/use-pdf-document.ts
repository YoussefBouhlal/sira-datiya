import { useEffect, useRef, useState } from 'react'
import type { Appearance, CvData } from '../../domain/cv/types'
import type { TemplateDefinition } from '../../templates/types'

let renderQueue = Promise.resolve()

export function generatePdfDocument(
  cv: CvData,
  appearance: Appearance,
  template: TemplateDefinition,
) {
  const result = renderQueue.then(async () => {
    const [{ pdf }, render] = await Promise.all([
      import('@react-pdf/renderer'),
      template.load(),
    ])
    return pdf(render({ cv, appearance })).toBlob()
  })
  renderQueue = result.then(
    () => {},
    () => {},
  )
  return result
}

export function usePdfDocument(
  cv: CvData,
  appearance: Appearance,
  template: TemplateDefinition,
) {
  const [result, setResult] = useState<{
    cv: CvData
    appearance: Appearance
    template: TemplateDefinition
    blob: Blob | null
    error: string
  } | null>(null)
  const queue = useRef(Promise.resolve())

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (cancelled) return
        try {
          const next = await generatePdfDocument(cv, appearance, template)
          if (!cancelled)
            setResult({ cv, appearance, template, blob: next, error: '' })
        } catch {
          if (!cancelled)
            setResult({
              cv,
              appearance,
              template,
              blob: null,
              error:
                'The PDF could not be generated. Your CV content is still saved. Try another template or reload the page.',
            })
        }
      })
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [cv, appearance, template])

  const loading =
    result?.cv !== cv ||
    result?.appearance !== appearance ||
    result?.template !== template
  return {
    blob: result?.blob ?? null,
    loading,
    error: loading ? '' : (result?.error ?? ''),
  }
}
