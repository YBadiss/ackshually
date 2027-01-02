// The browser's one sound system, shared by the microphone's level and the voice.

let context: AudioContext | null = null
export const sound = (): AudioContext => (context ??= new AudioContext())

/** Safari's way to say what the sound is for. `playback`: loud, and heard with the phone on silent; while recording, the
 *  voice would come out of the small speaker at the ear. */
export function soundFor(use: 'playback' | 'play-and-record'): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = use
}

/** How loud it is now, from 0 to 1. */
export function loudness(analyser: AnalyserNode): number {
  const wave = new Float32Array(analyser.fftSize)
  analyser.getFloatTimeDomainData(wave)
  return Math.min(1, Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length) * 6)
}
