import { css, type Handle } from 'remix/component'

import type { Rect } from './book.ts'

const PAD = 2.5
const OUTLINE = 1.6

/** The page dimmed except for the cited lines, outlined as one shape (the app's SpotlightOverlayView). In page points. */
export function Spotlight(handle: Handle<{ size: { w: number; h: number }; rects: Rect[] }>) {
  const id = `spot-${handle.id}`
  return () => {
    const { size, rects } = handle.props
    const boxes = (pad: number, fill: string) =>
      rects.map((r, i) => (
        <rect key={i} x={r.x * size.w - pad} y={r.y * size.h - pad} width={r.w * size.w + 2 * pad} height={r.h * size.h + 2 * pad} rx={pad} fill={fill} />
      ))
    return (
      <svg data-spotlight viewBox={`0 0 ${size.w} ${size.h}`} mix={css({ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' })}>
        <mask id={id}>
          <rect width={size.w} height={size.h} fill="#fff" />
          {boxes(PAD, '#000')}
        </mask>
        <g mask={`url(#${id})`}>
          <rect width={size.w} height={size.h} fill="var(--spotlight-dim)" />
          {boxes(PAD + OUTLINE, 'var(--highlight-outline)')}
        </g>
      </svg>
    )
  }
}
