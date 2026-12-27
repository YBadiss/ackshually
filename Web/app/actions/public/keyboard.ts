// The phone's on-screen keyboard covers the page instead of resizing it (`interactive-widget=resizes-visual`, and
// always on iPhone). These say how much it covers, and keep Safari from scrolling the page to the focused field.

export function watchKeyboard(onChange: (height: number) => void, signal: AbortSignal): void {
  const view = window.visualViewport
  if (!view) return
  const changed = () => {
    const covered = document.documentElement.clientHeight - view.height * view.scale
    // Less than this is a toolbar, or rounding.
    onChange(covered > 80 && isField(document.activeElement) ? Math.round(covered) : 0)
    if (view.scale === 1 && window.scrollY) window.scrollTo(0, 0)
  }
  view.addEventListener('resize', changed, { signal })
  view.addEventListener('scroll', changed, { signal })
  document.addEventListener('focusout', () => setTimeout(changed, 50), { signal })
}

const isField = (e: Element | null) => e instanceof HTMLTextAreaElement || e instanceof HTMLInputElement

/** Focuses a tapped field without Safari scrolling the page up to it: at that moment the field is near the top. */
export function focusInPlace(field: HTMLElement, signal: AbortSignal): void {
  field.addEventListener('touchend', (e) => {
    if (document.activeElement === field || (field as HTMLTextAreaElement).disabled) return
    e.preventDefault()
    field.style.transform = 'translateY(-2000px)'
    field.focus({ preventScroll: true })
    requestAnimationFrame(() => (field.style.transform = ''))
  }, { passive: false, signal })
}
