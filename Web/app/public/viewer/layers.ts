type HistoryLike = Pick<History, 'state' | 'pushState' | 'replaceState' | 'go'>

/**
 * The browser's Back button, one press per layer: the Ask screen (0), the rulebook (1), the full sheet (2). Opening a layer
 * adds a history entry; closing it on the page takes the entry back out, so Back never replays something already closed.
 */
export class Layers {
  private at: number
  private want: number
  private leaving = false

  constructor(
    private readonly history: HistoryLike,
    private readonly onBack: (layer: number) => void,
  ) {
    this.at = this.want = Layers.saved(history) ?? 0
    if (Layers.saved(history) === undefined) history.replaceState({ ...history.state, layer: 0 }, '')
  }

  /** The layer this history entry was on before a reload; undefined on a first visit. */
  static saved(history: HistoryLike): number | undefined {
    return (history.state as { layer?: number } | null)?.layer
  }

  set(layer: number): void {
    this.want = layer
    this.sync()
  }

  popped(): void {
    this.at = Layers.saved(this.history) ?? 0
    if (this.leaving) {
      this.leaving = false
      return this.sync()
    }
    this.want = this.at
    this.onBack(this.at)
  }

  private sync(): void {
    if (this.leaving || this.want === this.at) return
    if (this.want < this.at) {
      this.leaving = true
      return this.history.go(this.want - this.at)
    }
    while (this.at < this.want) this.history.pushState({ ...this.history.state, layer: ++this.at }, '')
  }
}
