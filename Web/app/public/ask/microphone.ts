import { type Ear, NoMicrophone } from './asking.ts'
import { loudness, sound, soundFor } from './sound.ts'

/** What the server takes, best first: Chrome and recent Safari, older Safari, Firefox. */
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']

/** Records while the button is held. The recording stays in memory until it's sent. */
export class Microphone implements Ear {
  private recorder: MediaRecorder | null = null
  private stream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  private attempt = 0

  get level(): number {
    return this.analyser ? loudness(this.analyser) : 0
  }

  async start(): Promise<void> {
    this.cancel()
    const n = this.attempt
    const type = typeof MediaRecorder === 'undefined' ? undefined : TYPES.find((x) => MediaRecorder.isTypeSupported(x))
    if (!navigator.mediaDevices || !type) throw new NoMicrophone('missing')
    soundFor('play-and-record')
    let stream: MediaStream
    try {
      // The voice is never on meanwhile, so there is no echo to cancel; on an iPhone, doing so also turns the volume down.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } })
    } catch (e) {
      const { name } = e as DOMException
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new NoMicrophone('refused')
      if (name === 'NotFoundError') throw new NoMicrophone('missing')
      throw e
    }
    // Let go while the browser was asking.
    if (n !== this.attempt) return turnOff(stream)
    this.stream = stream
    this.analyser = sound().createAnalyser()
    sound().createMediaStreamSource(stream).connect(this.analyser)
    this.recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 })
    this.recorder.start()
  }

  async stop(): Promise<Blob | null> {
    const { recorder } = this
    if (!recorder || recorder.state === 'inactive') return (this.cancel(), null)
    const recording = await new Promise<Blob>((done) => {
      recorder.addEventListener('dataavailable', (e) => done(e.data), { once: true })
      recorder.stop()
    })
    // A press since then has its own.
    if (this.recorder === recorder) this.cancel()
    return recording.size ? recording : null
  }

  cancel(): void {
    this.attempt++
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop()
    if (this.stream) turnOff(this.stream)
    this.recorder = this.stream = this.analyser = null
  }
}

const turnOff = (stream: MediaStream): void => stream.getTracks().forEach((track) => track.stop())

/** The browser will ask before it lets us listen, as far as it tells. */
export async function willAskForMicrophone(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'prompt'
  } catch {
    return true
  }
}
