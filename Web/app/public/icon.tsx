import type { Handle } from 'remix/component'

// The outline icons of the mockups (docs/design/web/kit.js).
const paths = {
  camera: 'M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 10a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  send: 'M12 19V5M6 11l6-6 6 6',
  seal: 'M12 3l2.4 1.8h3l.9 2.8 2.4 1.9-.9 2.9.9 2.9-2.4 1.8-.9 2.9h-3L12 21.8 9.6 20h-3l-.9-2.9-2.4-1.8.9-2.9-.9-2.9 2.4-1.8.9-2.9h3zM8.5 12.2l2.4 2.4 4.6-4.8',
  search: 'M11 4.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM16 16l4.5 4.5',
  up: 'M7 11l4-8c1.7 0 2.5 1.2 2.2 2.8L12.7 9H18a2 2 0 012 2.4l-1.3 7A2 2 0 0116.7 20H7zM7 11H4v9h3',
  down: 'M17 13l-4 8c-1.7 0-2.5-1.2-2.2-2.8l.5-3.2H6a2 2 0 01-2-2.4l1.3-7A2 2 0 017.3 4H17zM17 13h3V4h-3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  play: 'M8 5l11 7-11 7z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  phone: 'M8.5 2.5h7a2 2 0 012 2v15a2 2 0 01-2 2h-7a2 2 0 01-2-2v-15a2 2 0 012-2zM10.800 5h2.400',
  mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5.5 11.5a6.5 6.5 0 0013 0M12 18v3M9 21h6',
  wave: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3',
  again: 'M4 5v5h5M4.6 10a8 8 0 11-.5 4',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
}

export function Icon(handle: Handle<{ name: keyof typeof paths }>) {
  return () => (
    <svg class={`icon ${handle.props.name}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[handle.props.name]} />
    </svg>
  )
}
