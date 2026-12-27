import { clientEntry, on, type Handle } from 'remix/component'

/** The 6 digits, typed, pasted or filled in from the email; the form goes by itself after the sixth. */
export const CodeField = clientEntry(import.meta.url, function CodeField(handle: Handle<{ label: string }>) {
  // Autofill on the iPhone says twice that the field changed.
  let sent = ''
  return () => (
    <input
      id="code"
      name="code"
      class="input code"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]*"
      maxLength={7}
      required
      autoFocus
      aria-label={handle.props.label}
      mix={on('input', (e) => {
        const field = e.currentTarget as HTMLInputElement
        field.value = field.value.replace(/\D/g, '').slice(0, 6)
        if (field.value === sent) return
        sent = field.value.length === 6 ? field.value : ''
        if (sent) field.form?.requestSubmit()
      })}
    />
  )
})
