// Port of Core's FragmentMatcher (spec §4 step 2): covers a quote with long fragments that each match the page
// text, with unrelated text allowed in between (multi-column pages interleave lines in the text layer).

export interface Fragment {
  /** [lo, hi) in the quote's normalized chars. */
  qLo: number
  qHi: number
  /** [lo, hi) in the page's normalized chars. */
  tLo: number
  tHi: number
  /** Characters skipped inside the fragment (bridged gaps). */
  errors: number
}

export const seedChars = 10
export const minFragmentChars = 20
export const minFragmentWords = 4
export const maxGap = 3
export const resumeChars = 4

export function fragments(q: Int32Array, wordStarts: boolean[], t: Int32Array): Fragment[] {
  const m = q.length
  const n = t.length
  if (m < minFragmentChars || n < minFragmentChars) return []
  const qUsed = new Uint8Array(m)
  const tUsed = new Uint8Array(n)
  const found: Fragment[] = []
  for (;;) {
    const seed = longestCommonRun(q, qUsed, t, tUsed)
    if (!seed || seed.qHi - seed.qLo < seedChars) break
    const f = extend(seed, q, qUsed, t, tUsed)
    const kept = trimToWords(f, wordStarts)
    const claim = kept ?? f
    for (let i = claim.qLo; i < claim.qHi; i++) qUsed[i] = 1
    for (let j = claim.tLo; j < claim.tHi; j++) tUsed[j] = 1
    if (kept) found.push(kept)
  }
  return found
    .filter((f) => f.qHi - f.qLo >= minFragmentChars && words(f.qLo, f.qHi, wordStarts) >= minFragmentWords)
    .sort((a, b) => a.qLo - b.qLo)
}

export function trimToWords(f: Fragment, ws: boolean[]): Fragment | null {
  let lo = f.qLo
  let hi = f.qHi
  while (lo < hi && !ws[lo]) lo++
  while (hi > lo && hi < ws.length && !ws[hi]) hi--
  if (hi <= lo) return null
  const tLo = f.tLo + (lo - f.qLo)
  const tHi = f.tHi - (f.qHi - hi)
  return tHi > tLo ? { qLo: lo, qHi: hi, tLo, tHi, errors: f.errors } : null
}

export function words(lo: number, hi: number, ws: boolean[]): number {
  let c = 0
  for (let i = lo; i < hi; i++) if (ws[i]) c++
  return c
}

function longestCommonRun(q: Int32Array, qUsed: Uint8Array, t: Int32Array, tUsed: Uint8Array): Fragment | null {
  const n = t.length
  let prev = new Int32Array(n + 1)
  let cur = new Int32Array(n + 1)
  let best = 0, bestI = 0, bestJ = 0
  for (let i = 1; i <= q.length; i++) {
    const qc = q[i - 1]!
    const qFree = !qUsed[i - 1]
    for (let j = 1; j <= n; j++) {
      if (qFree && !tUsed[j - 1] && t[j - 1] === qc) {
        const l = prev[j - 1]! + 1
        cur[j] = l
        if (l > best) {
          best = l
          bestI = i
          bestJ = j
        }
      } else {
        cur[j] = 0
      }
    }
    ;[prev, cur] = [cur, prev]
  }
  if (best === 0) return null
  return { qLo: bestI - best, qHi: bestI, tLo: bestJ - best, tHi: bestJ, errors: 0 }
}

function extend(seed: Fragment, q: Int32Array, qUsed: Uint8Array, t: Int32Array, tUsed: Uint8Array): Fragment {
  const f = { ...seed }
  const free = (i: number, j: number): boolean =>
    i >= 0 && j >= 0 && i < q.length && j < t.length && !qUsed[i] && !tUsed[j] && q[i] === t[j]
  const gapFree = (qLo: number, qHi: number, tLo: number, tHi: number): boolean => {
    if (qLo < 0 || tLo < 0 || qHi > q.length || tHi > t.length) return false
    for (let i = qLo; i < qHi; i++) if (qUsed[i]) return false
    for (let j = tLo; j < tHi; j++) if (tUsed[j]) return false
    return true
  }
  // Right.
  for (;;) {
    let step: { dq: number; dt: number; run: number } | null = null
    search: for (let cost = 0; cost <= maxGap; cost++) {
      for (let dq = 0; dq <= cost; dq++) {
        const dt = cost - dq
        if (!gapFree(f.qHi, f.qHi + dq, f.tHi, f.tHi + dt)) continue
        let run = 0
        while (free(f.qHi + dq + run, f.tHi + dt + run)) run++
        if (run >= resumeChars) {
          step = { dq, dt, run }
          break search
        }
      }
    }
    if (!step) break
    f.qHi += step.dq + step.run
    f.tHi += step.dt + step.run
    f.errors += Math.max(step.dq, step.dt)
  }
  // Left.
  for (;;) {
    let step: { dq: number; dt: number; run: number } | null = null
    search: for (let cost = 0; cost <= maxGap; cost++) {
      for (let dq = 0; dq <= cost; dq++) {
        const dt = cost - dq
        if (!gapFree(f.qLo - dq, f.qLo, f.tLo - dt, f.tLo)) continue
        let run = 0
        while (free(f.qLo - 1 - dq - run, f.tLo - 1 - dt - run)) run++
        if (run >= resumeChars) {
          step = { dq, dt, run }
          break search
        }
      }
    }
    if (!step) break
    f.qLo -= step.dq + step.run
    f.tLo -= step.dt + step.run
    f.errors += Math.max(step.dq, step.dt)
  }
  return f
}
