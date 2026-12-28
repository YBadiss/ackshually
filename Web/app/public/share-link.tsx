import { clientEntry, on, type Handle } from 'remix/component'

/** Shares a link with the phone's own sheet; copies it on a computer (`share` is ''), or where there's no sheet. */
export const ShareLink = clientEntry(import.meta.url, function ShareLink(handle: Handle<{ url: string; share: string; copy: string; copied: string }>) {
  let done = false
  const press = async () => {
    const { url, share } = handle.props
    if (share && 'share' in navigator) {
      // Closing the sheet without sharing is an error to the browser, not to us.
      await navigator.share({ url }).catch(() => {})
      return
    }
    await navigator.clipboard.writeText(url)
    done = true
    void handle.update()
  }
  return () => (
    <button type="button" class="tinted" data-url={handle.props.url} aria-live="polite" mix={on('click', () => void press())}>
      {done ? handle.props.copied : handle.props.share || handle.props.copy}
    </button>
  )
})
