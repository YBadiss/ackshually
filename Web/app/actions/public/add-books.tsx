import { clientEntry, on, ref, type Handle } from 'remix/component'

type Added = { id: number; name: string; state: 'waiting' | 'sending' | 'preparing' | 'ready' | 'failed'; share: number; error?: string; href?: string; cancel?: () => void }

const AT_ONCE = 2

/** ＋ Add PDFs: from the phone's file picker, or dropped anywhere on the page. They go to this trial's server on the Mac, nowhere else. */
export const AddBooks = clientEntry(import.meta.url, function AddBooks(handle: Handle<{ addHref: string }>) {
  const added: Added[] = []
  const files = new Map<number, File>()
  let over = false
  let input: HTMLInputElement

  const add = (list: Iterable<File>) => {
    for (const file of list) {
      const id = added.length
      const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      added.push({ id, name: file.name, state: pdf ? 'waiting' : 'failed', share: 0, ...(pdf ? {} : { error: 'That file isn’t a PDF.' }) })
      if (pdf) files.set(id, file)
    }
    pump()
  }

  const pump = () => {
    for (const a of added) {
      if (added.filter((x) => x.state === 'sending' || x.state === 'preparing').length >= AT_ONCE) break
      if (a.state === 'waiting') send(a, files.get(a.id)!)
    }
    void handle.update()
  }

  // XMLHttpRequest, because `fetch` can't say how much has been sent.
  const send = (a: Added, file: File) => {
    const request = new XMLHttpRequest()
    const end = (change: Partial<Added>) => {
      Object.assign(a, change, { cancel: undefined })
      files.delete(a.id)
      pump()
    }
    a.state = 'sending'
    a.cancel = () => request.abort()
    request.open('POST', handle.props.addHref)
    request.setRequestHeader('content-type', 'application/pdf')
    request.setRequestHeader('x-file-name', encodeURIComponent(file.name))
    request.responseType = 'json'
    request.upload.onprogress = (e) => {
      a.share = e.loaded / e.total
      if (a.share === 1) a.state = 'preparing'
      void handle.update()
    }
    request.onload = () => {
      const { href, error } = (request.response ?? {}) as { href?: string; error?: string }
      end(href ? { state: 'ready', href } : { state: 'failed', error: error ?? 'Couldn’t add this PDF.' })
    }
    request.onerror = () => end({ state: 'failed', error: 'The connection was lost.' })
    request.onabort = () => end({ state: 'failed', error: 'Cancelled.' })
    request.send(file)
  }

  const listenForDrops = (signal: AbortSignal) => {
    let inside = 0
    const hover = (change: number) => {
      inside = Math.max(0, inside + change)
      if (over === inside > 0) return
      over = inside > 0
      void handle.update()
    }
    const dragsFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    addEventListener('dragenter', (e) => dragsFiles(e) && hover(1), { signal })
    addEventListener('dragleave', (e) => dragsFiles(e) && hover(-1), { signal })
    addEventListener('dragover', (e) => dragsFiles(e) && e.preventDefault(), { signal })
    addEventListener('drop', (e) => {
      if (!dragsFiles(e)) return
      e.preventDefault()
      hover(-inside)
      add(e.dataTransfer!.files)
    }, { signal })
  }

  const says = (a: Added) =>
    ({ waiting: 'Waiting…', sending: `Sending… ${Math.round(a.share * 100)}%`, preparing: 'Making page pictures…', ready: 'Added', failed: a.error ?? 'Failed' })[a.state]

  return () => (
    <section data-add data-over={over ? '' : undefined} aria-label="Add rulebooks" mix={ref((_, signal) => listenForDrops(signal))}>
      <button type="button" mix={on('click', () => input.click())}>
        ＋ Add PDFs
      </button>
      <span>{over ? 'Drop them here' : 'or drop them on this page'}</span>
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        mix={[
          ref((node) => (input = node as HTMLInputElement)),
          on('change', (e) => {
            add([...(e.currentTarget.files ?? [])])
            e.currentTarget.value = ''
          }),
        ]}
      />
      <ul aria-live="polite">
        {added.map((a) => (
          <li key={a.id} data-state={a.state}>
            {a.href ? (
              <a href={a.href} data-rmx-document>
                {a.name}
              </a>
            ) : (
              <span>{a.name}</span>
            )}
            <small>{says(a)}</small>
            {(a.state === 'sending' || a.state === 'preparing') && <progress max={1} {...(a.state === 'sending' ? { value: a.share } : {})} aria-label={`Adding ${a.name}`} />}
            {a.cancel && a.state === 'sending' && (
              <button type="button" aria-label={`Cancel ${a.name}`} mix={on('click', () => a.cancel?.())}>
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
})
