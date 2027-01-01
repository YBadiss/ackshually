import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

// A headless Chrome driven over its own protocol, with real touch input: no browser-testing dependency.

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

export type Screen = { name: string; width: number; height: number; touch: boolean }
type Reply = { id?: number; method?: string; params?: unknown; result?: Record<string, unknown>; error?: { message: string }; sessionId?: string }
type Point = { x: number; y: number }

export class Chrome {
  private id = 0
  private readonly replies = new Map<number, (r: Reply) => void>()
  private session = ''
  private context = ''
  readonly errors: string[] = []
  private onFrame: ((data: string, time: number) => void) | null = null

  private constructor(
    private readonly socket: WebSocket,
    private readonly quit: () => void,
    readonly pid: number,
  ) {
    socket.addEventListener('message', (m) => {
      const r = JSON.parse(String(m.data)) as Reply
      if (r.id) this.replies.get(r.id)?.(r)
      else if (r.method === 'Runtime.exceptionThrown') this.errors.push(JSON.stringify(r.params).slice(0, 600))
      else if (r.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes((r.params as { type: string }).type)) this.errors.push(JSON.stringify(r.params).slice(0, 600))
      else if (r.method === 'Network.responseReceived') {
        const { response, type } = r.params as { response: { url: string; status: number }; type: string }
        if (response.status >= 400 && type !== 'Document') this.errors.push(`${response.status} ${response.url}`)
      } else if (r.method === 'Page.screencastFrame') {
        const { data, metadata, sessionId } = r.params as { data: string; metadata: { timestamp: number }; sessionId: number }
        this.onFrame?.(data, metadata.timestamp)
        void this.send('Page.screencastFrameAck', { sessionId })
      }
    })
  }

  static async open(flags: string[] = []): Promise<Chrome> {
    const profile = mkdtempSync(path.join(tmpdir(), 'ackshually-chrome-'))
    const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--ignore-certificate-errors', '--hide-scrollbars', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio', ...flags, 'about:blank']
    const child = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    const url = await new Promise<string>((resolve) => {
      let out = ''
      child.stderr.on('data', (d) => {
        const at = (out += d).match(/ws:\/\/\S+/)
        if (at) resolve(at[0])
      })
    })
    const socket = new WebSocket(url)
    await new Promise((resolve) => socket.addEventListener('open', resolve))
    const quit = () => {
      child.once('exit', () => rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }))
      child.kill()
    }
    process.once('exit', () => child.kill())
    return new Chrome(socket, quit, child.pid!)
  }

  close(): void {
    this.socket.close()
    this.quit()
  }

  async send(method: string, params: object = {}, session = this.session): Promise<Record<string, unknown>> {
    const id = ++this.id
    this.socket.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }))
    const r = await new Promise<Reply>((resolve) => this.replies.set(id, resolve))
    this.replies.delete(id)
    if (r.error) throw new Error(`${method}: ${r.error.message}`)
    return r.result!
  }

  /** The cookies the next tabs start with. */
  cookies: { name: string; value: string; url: string }[] = []

  /** A fresh tab (no history, no storage) of this size. */
  async tab(screen: Screen, url: string): Promise<void> {
    if (this.context) await this.send('Target.disposeBrowserContext', { browserContextId: this.context }, '')
    this.errors.length = 0
    const { browserContextId } = await this.send('Target.createBrowserContext', {}, '')
    this.context = browserContextId as string
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', browserContextId }, '')
    this.session = (await this.send('Target.attachToTarget', { targetId, flatten: true }, '')).sessionId as string
    for (const domain of ['Page', 'Runtime', 'Network']) await this.send(`${domain}.enable`)
    if (this.cookies.length) await this.send('Network.setCookies', { cookies: this.cookies })
    await this.resize(screen)
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: screen.touch, maxTouchPoints: 5 })
    await this.go(url)
  }

  resize({ width, height, touch }: Screen): Promise<unknown> {
    const angle = width > height ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 }
    return this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch, screenOrientation: angle })
  }

  async go(url: string): Promise<void> {
    await this.send('Page.navigate', { url })
    await this.until('location.protocol !== "about:" && document.readyState === "complete"')
    await sleep(500)
  }

  async reload(): Promise<void> {
    await this.send('Page.reload')
    await sleep(200)
    await this.until('document.readyState === "complete"')
    await sleep(500)
  }

  async eval<T>(expression: string): Promise<T> {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: false })
    if (r.exceptionDetails) throw new Error(`${expression}: ${JSON.stringify(r.exceptionDetails).slice(0, 400)}`)
    return (r.result as { value: T }).value
  }

  async until(expression: string, ms = 20_000): Promise<void> {
    const end = Date.now() + ms
    while (!(await this.eval<boolean>(`!!(${expression})`).catch(() => false))) {
      if (Date.now() > end) throw new Error(`Never happened: ${expression}`)
      await sleep(40)
    }
  }

  box(selector: string): Promise<{ x: number; y: number; w: number; h: number }> {
    return this.eval(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })()`)
  }

  async middle(selector: string): Promise<Point> {
    const b = await this.box(selector)
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
  }

  touch(type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]): Promise<unknown> {
    return this.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) })
  }

  /** One finger from `from` by `by`, in `ms`. `hold` rests before lifting, so it isn't a flick. */
  async drag(from: Point, by: Point, ms = 300, hold = 0, during?: () => Promise<void>): Promise<void> {
    void this.touch('touchStart', [from])
    // Where the finger is depends on the clock, so the speed is right even when a busy Mac answers slowly.
    const start = Date.now()
    for (let share = 0; share < 1; ) {
      await sleep(8)
      share = Math.min(1, (Date.now() - start) / ms)
      const moved = this.touch('touchMove', [{ x: from.x + by.x * share, y: from.y + by.y * share }])
      // Lifting without a rest is what makes a flick, so it doesn't wait for the page to have drawn the last move.
      if (share < 1 || hold || during) await moved
    }
    if (hold) await sleep(hold)
    await during?.()
    await this.touch('touchEnd', [])
  }

  async tap(at: Point): Promise<void> {
    await this.touch('touchStart', [at])
    await sleep(40)
    await this.touch('touchEnd', [])
  }

  async pinch(at: Point, from: number, to: number): Promise<void> {
    const fingers = (d: number) => [{ x: at.x - d / 2, y: at.y }, { x: at.x + d / 2, y: at.y }]
    await this.touch('touchStart', fingers(from))
    for (let i = 1; i <= 20; i++) {
      await sleep(16)
      await this.touch('touchMove', fingers(from + ((to - from) * i) / 20))
    }
    await this.touch('touchEnd', [])
  }

  async key(key: string): Promise<void> {
    for (const type of ['rawKeyDown', 'keyUp']) await this.send('Input.dispatchKeyEvent', { type, key, code: key, ...(key === 'Escape' ? { windowsVirtualKeyCode: 27 } : {}) })
  }

  type(text: string): Promise<unknown> {
    return this.send('Input.insertText', { text })
  }

  async back(): Promise<void> {
    await this.eval('history.back()')
    await sleep(500)
  }

  async screenshot(): Promise<Buffer> {
    return Buffer.from((await this.send('Page.captureScreenshot', { format: 'png' })).data as string, 'base64')
  }

  /** Frames as they are painted, until the returned function is called. */
  async record(onFrame: (data: Buffer, time: number) => void): Promise<() => Promise<void>> {
    this.onFrame = (data, time) => onFrame(Buffer.from(data, 'base64'), time)
    await this.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 })
    return async () => {
      await this.send('Page.stopScreencast')
      this.onFrame = null
    }
  }
}
