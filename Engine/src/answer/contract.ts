// The answer contract (SPEC §3), as in Core's Models.swift. Property order == streaming order.

/** `needs_more`: no answer yet, the verdict says what is missing (only for clients that know the other kinds, `kinds`). */
export type Confidence = 'stated' | 'inferred' | 'not_covered' | 'needs_more'

export interface NormalizedBox {
  x: number
  y: number
  w: number
  h: number
}

export interface Evidence {
  /** 1-based physical page of the sent PDF. */
  page: number
  /** Exact passage; null for pure figures. */
  quote: string | null
  box: NormalizedBox | null
}

export interface Step {
  title: string | null
  text: string
  /** What it scores, when the question was to count points. */
  points?: number
  evidence: Evidence[]
}

export interface Branch {
  condition: string
  verdict: string
  steps: Step[]
}

export interface Answer {
  restated_question: string
  verdict: string
  confidence: Confidence
  /** Only when asked out loud (Game Night): the why, said after the verdict. */
  spoken_answer?: string
  branches: Branch[]
  assumptions: string[]
  steps: Step[]
  needs_web: boolean
}

/** A photo sent with a question. */
export interface Photo {
  /** sha256 of its bytes. */
  id: string
  jpeg: Uint8Array
}

export interface Turn {
  question: string
  photos?: Photo[]
  answer: Answer | null
  rawAssistantText: string
}

export class DecodeError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(o: Record<string, unknown>, k: string): string {
  const v = o[k]
  if (typeof v !== 'string') throw new DecodeError(`${k}: expected a string`)
  return v
}

function arr(o: Record<string, unknown>, k: string): unknown[] {
  const v = o[k]
  if (v === undefined || v === null) return []
  if (!Array.isArray(v)) throw new DecodeError(`${k}: expected an array`)
  return v
}

function box(v: unknown): NormalizedBox | null {
  if (v === undefined || v === null) return null
  if (!isObj(v)) throw new DecodeError('box: expected an object')
  const n = (k: string): number => {
    if (typeof v[k] !== 'number') throw new DecodeError(`box.${k}: expected a number`)
    return v[k] as number
  }
  return { x: n('x'), y: n('y'), w: n('w'), h: n('h') }
}

/** Evidence, normalized: a blank quote becomes null. */
export function decodeEvidence(v: unknown): Evidence {
  if (!isObj(v)) throw new DecodeError('evidence: expected an object')
  if (typeof v.page !== 'number' || !Number.isInteger(v.page)) throw new DecodeError('page: expected an integer')
  const q = v.quote
  if (q !== undefined && q !== null && typeof q !== 'string') throw new DecodeError('quote: expected a string')
  return { page: v.page, quote: typeof q === 'string' && q.trim() !== '' ? q : null, box: box(v.box) }
}

export function decodeStep(v: unknown): Step {
  if (!isObj(v)) throw new DecodeError('step: expected an object')
  const t = typeof v.title === 'string' ? v.title.trim() : null
  const points = typeof v.points === 'number' && Number.isInteger(v.points) ? { points: v.points } : {}
  return { title: t ? t : null, text: str(v, 'text'), ...points, evidence: arr(v, 'evidence').map(decodeEvidence) }
}

export function decodeBranch(v: unknown): Branch {
  if (!isObj(v)) throw new DecodeError('branch: expected an object')
  return { condition: str(v, 'condition'), verdict: str(v, 'verdict'), steps: arr(v, 'steps').map(decodeStep) }
}

export function decodeConfidence(v: unknown): Confidence {
  if (v === 'stated' || v === 'inferred' || v === 'not_covered' || v === 'needs_more') return v
  throw new DecodeError(`confidence: unknown value ${JSON.stringify(v)}`)
}

export function decodeAnswer(v: unknown): Answer {
  if (!isObj(v)) throw new DecodeError('answer: expected an object')
  const confidence = decodeConfidence(v.confidence)
  return {
    restated_question: str(v, 'restated_question'),
    verdict: str(v, 'verdict'),
    confidence,
    ...(typeof v.spoken_answer === 'string' && v.spoken_answer.trim() ? { spoken_answer: v.spoken_answer } : {}),
    branches: arr(v, 'branches').map(decodeBranch),
    assumptions: arr(v, 'assumptions').map((a) => {
      if (typeof a !== 'string') throw new DecodeError('assumptions: expected strings')
      return a
    }),
    steps: arr(v, 'steps').map(decodeStep),
    needs_web: typeof v.needs_web === 'boolean' ? v.needs_web : confidence === 'inferred' || confidence === 'not_covered',
  }
}

export const mapEvidence = (s: Step, f: (e: Evidence) => Evidence): Step => ({ ...s, evidence: s.evidence.map(f) })
