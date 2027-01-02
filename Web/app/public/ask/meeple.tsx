import type { Handle } from 'remix/component'

const INK = '#3d1602'
const PAPER = '#fdf0da'
const COVER = '#2f6f73'

/** The meeple. `reads`: it holds a rulebook and its pages turn (ask.css); still, with Reduce Motion. The iPhone app's is
 *  `Meeple.swift`: same drawing, same numbers. */
export function Meeple(handle: Handle<{ src: string; reads?: boolean }>) {
  return () => (
    <span data-meeple aria-hidden="true">
      <img src={handle.props.src} alt="" decoding="sync" />
      {handle.props.reads && (
        <svg data-book viewBox="0 0 512 512" preserveAspectRatio="xMidYMax meet" stroke={INK} stroke-width="13" stroke-linejoin="round" stroke-linecap="round">
          <path fill={COVER} d="M66 326 L446 326 L460 494 L52 494 Z" />
          <Page side="left" />
          <Page side="right" />
          <g data-leaf>
            <Page side="right" />
          </g>
          <path fill="none" d="M256 338 V486" />
        </svg>
      )}
    </span>
  )
}

/** A page and its lines, from the spine (x = 256) outwards. */
function Page(handle: Handle<{ side: 'left' | 'right' }>) {
  return () => (
    <g transform={handle.props.side === 'left' ? 'matrix(-1 0 0 1 512 0)' : undefined}>
      <path fill={PAPER} d="M256 338 C300 312 370 308 422 316 L434 470 C376 462 304 466 256 486 Z" />
      <path fill="none" stroke-width="9" opacity=".35" d="M290 362 C324 350 360 347 394 349 M291 394 C326 383 364 380 398 382 M292 426 C318 418 340 415 364 415" />
    </g>
  )
}
