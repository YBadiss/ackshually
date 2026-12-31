import type { Step } from './contract.ts'

// Counting points: the model lists what scores (`scores`) before it says the total, and the total people see is added up here.

const NUMBER = /-?\d{1,3}(?:[ ,.\u00a0\u202f]\d{3})+(?!\d)|-?\d+/

export class Total {
  private readonly points: number[]
  /** The total as the model wrote it, when it added up wrong. */
  private wrong: string | null = null

  constructor(scores: unknown = []) {
    this.points = Array.isArray(scores) ? scores.map((s) => (s as { points?: unknown } | null)?.points).filter((p) => typeof p === 'number') : []
  }

  private get sum(): number {
    return this.points.reduce((a, b) => a + b, 0)
  }

  /** The verdict starts with the total. */
  verdict(text: string): string {
    const said = this.points.length ? NUMBER.exec(text)?.[0] : undefined
    if (said === undefined || Number(said.replace(/[^\d-]/g, '')) === this.sum) return text
    this.wrong = said
    return text.replace(said, String(this.sum))
  }

  spoken(text: string): string {
    return this.wrong === null ? text : text.replace(new RegExp(`(?<![\\d-])${this.wrong}(?!\\d)`, 'g'), String(this.sum))
  }

  step(s: Step, index: number): Step {
    const points = this.points[index]
    return points === undefined ? s : { ...s, points }
  }
}
