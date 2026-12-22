;(() => {
  const dialog = document.querySelector('.template-preview')
  if (!(dialog instanceof HTMLDialogElement) || !dialog.showModal) return
  const image = dialog.querySelector('[data-template-image]')
  const title = dialog.querySelector('#template-preview-title')
  const use = dialog.querySelector('[data-template-use]')
  const close = dialog.querySelector('[data-template-close]')
  const stage = dialog.querySelector('.template-preview-stage')
  if (!image || !title || !use || !close || !stage) return

  const previewLabel = title.textContent
  let trigger = null
  let previousOverflow = ''
  document.querySelectorAll('[data-template-preview]').forEach((card) => {
    card.setAttribute('aria-haspopup', 'dialog')
    card.setAttribute(
      'aria-label',
      `${previewLabel}: ${card.dataset.templateLabel}`,
    )
    card.addEventListener('click', (event) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const thumbnail = card.querySelector('img')
      if (!thumbnail) return
      image.src = thumbnail.src
      image.srcset = thumbnail.srcset
      image.sizes =
        '(max-width: 640px) calc(100vw - 64px), (max-width: 712px) calc(100vw - 80px), 632px'
      image.alt = thumbnail.alt
      title.textContent = card.dataset.templateLabel
      use.href = card.href
      trigger = card
      previousOverflow = document.body.style.overflow
      dialog.showModal()
      event.preventDefault()
      document.body.style.overflow = 'hidden'
      stage.scrollTop = 0
      close.focus()
    })
  })
  close.addEventListener('click', () => dialog.close())
  const outside = (event) => {
    const bounds = dialog.getBoundingClientRect()
    return (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
  }
  let startedOutside = false
  dialog.addEventListener('pointerdown', (event) => {
    startedOutside = outside(event)
  })
  dialog.addEventListener('click', (event) => {
    if (startedOutside && outside(event)) dialog.close()
    startedOutside = false
  })
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    if (event.shiftKey && document.activeElement === close) {
      event.preventDefault()
      use.focus()
    } else if (!event.shiftKey && document.activeElement === use) {
      event.preventDefault()
      close.focus()
    }
  })
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow
    trigger?.focus({ preventScroll: true })
  })
})()
