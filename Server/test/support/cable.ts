import { connect, createServer, type AddressInfo, type Server, type Socket } from 'node:net'

/** Between the server and Postgres, to cut it off. */
export class Cable {
  private readonly sockets = new Set<Socket>()
  private readonly server: Server
  private cut = false
  url = ''
  constructor(target: string) {
    const to = new URL(target)
    this.server = createServer((a) => {
      if (this.cut) return void a.destroy()
      const b = connect(Number(to.port), to.hostname)
      for (const [x, y] of [[a, b], [b, a]] as const) {
        this.sockets.add(x)
        x.on('error', () => {}).on('close', () => y.destroy())
        x.pipe(y)
      }
    })
  }
  async plug(target: string): Promise<this> {
    await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r))
    const url = new URL(target)
    url.hostname = '127.0.0.1'
    url.port = String((this.server.address() as AddressInfo).port)
    this.url = url.toString()
    return this
  }
  set down(cut: boolean) {
    this.cut = cut
    if (cut) for (const s of this.sockets) s.destroy()
  }
  close(): void {
    this.down = true
    this.server.close()
  }
}
