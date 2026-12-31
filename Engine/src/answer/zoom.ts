import type { StreamCall } from './provider.ts'
import { addUsage, type AnswerEvent, emptyUsage, type ReplyBlock, SSEAnswerParser, type TokenUsage } from './stream.ts'

// Looking closer at a question's photos: the model asks for pieces of them, and answers once it has seen enough.

/** A piece of a photo, in its pixels, then turned clockwise. */
export interface Area {
  x: number
  y: number
  w: number
  h: number
  rotate: 0 | 90 | 180 | 270
}

/** The piece as a JPEG, big enough to read. */
export type Zoomer = (jpeg: Uint8Array, area: Area) => Promise<Uint8Array>

/** Rounds of looking, and pieces in all. */
const ROUNDS = 4
const PIECES = 8

const integer = { type: 'integer' }
export const zoomTool = {
  name: 'zoom',
  description:
    'Shows a piece of one of the player\'s photos bigger. Use it before you start the answer when the ruling or the count depends on ' +
    'something too small to be sure of: how high a stack is, a number on a card, pieces that hide one another. Ask for all ' +
    'the pieces you need at once. Not needed when the photo is clear enough.',
  strict: true,
  eager_input_streaming: true,
  input_schema: {
    type: 'object',
    properties: {
      photo: { ...integer, description: 'Which photo: 1 is the first one in the conversation' },
      x: { ...integer, description: 'Left edge, in pixels of the photo' },
      y: { ...integer, description: 'Top edge, in pixels of the photo' },
      w: { ...integer, description: 'Width in pixels' },
      h: { ...integer, description: 'Height in pixels' },
      rotate: { type: 'integer', enum: [0, 90, 180, 270], description: 'Degrees to turn it clockwise, to read what is upside down' },
    },
    required: ['photo', 'x', 'y', 'w', 'h', 'rotate'],
    additionalProperties: false,
  },
}

type Message = { role: string; content: string | { type: string; source?: { data?: string } }[] }
type Body = { messages: Message[]; [k: string]: unknown }

const photosOf = (messages: Message[]): Uint8Array[] =>
  messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content.filter((c) => c.type === 'image').map((c) => Buffer.from(c.source?.data ?? '', 'base64'))))

const area = (v: unknown): (Area & { photo: number }) | null => {
  const o = (v ?? {}) as Record<string, unknown>
  const ok = ['photo', 'x', 'y', 'w', 'h'].every((k) => Number.isInteger(o[k])) && [0, 90, 180, 270].includes(o.rotate as number)
  return ok ? (o as unknown as Area & { photo: number }) : null
}

/** A streamed request that goes on, one more request each time, for as long as the model asks for a closer look. */
export class ZoomingCall {
  private readonly body: string
  private readonly model: string
  private readonly zoom: Zoomer
  private readonly send: (body: string, parser: SSEAnswerParser) => StreamCall
  private before: TokenUsage = emptyUsage()
  private current: SSEAnswerParser
  private pieces = 0

  constructor(body: string, model: string, zoom: Zoomer, send: (body: string, parser: SSEAnswerParser) => StreamCall) {
    this.body = body
    this.model = model
    this.zoom = zoom
    this.send = send
    this.current = new SSEAnswerParser(model)
  }

  get usage(): TokenUsage {
    return addUsage(this.before, this.current.usage)
  }

  async *events(): AsyncGenerator<AnswerEvent> {
    let text = this.body
    let body: Body | null = null
    let photos: Uint8Array[] = []
    let started = false
    for (let round = 1; ; round++) {
      let again = false
      for await (const e of this.send(text, this.current).events()) {
        if (e.type === 'completed') {
          again = e.result.stopReason === 'tool_use' && round <= ROUNDS
          if (!again) yield { ...e, result: { ...e.result, usage: this.usage, ...(this.pieces ? { zooms: this.pieces } : {}) } }
        } else if (e.type !== 'first_token' || !started) {
          started ||= e.type === 'first_token'
          yield e
        }
      }
      if (!again) return
      body ??= JSON.parse(text) as Body
      if (round === 1) photos = photosOf(body.messages)
      const reply = this.current.content
      const results = await Promise.all(reply.filter((b) => b.type === 'tool_use').map((b) => this.look(b, photos)))
      body.messages.push({ role: 'assistant', content: reply }, { role: 'user', content: results })
      // Enough looking: the last request has to answer.
      if (round === ROUNDS) body.tool_choice = { type: 'none' }
      text = JSON.stringify(body)
      this.before = this.usage
      this.current = new SSEAnswerParser(this.model)
    }
  }

  private async look(call: ReplyBlock, photos: Uint8Array[]): Promise<{ type: string; [k: string]: unknown }> {
    const result = { type: 'tool_result', tool_use_id: call.id }
    const a = area(call.input)
    const photo = a && photos[a.photo - 1]
    if (!a || !photo) return { ...result, is_error: true, content: 'No such photo or piece.' }
    if (this.pieces >= PIECES) return { ...result, is_error: true, content: 'No more zooming: answer with what you saw, and say in assumptions what you are not sure of.' }
    this.pieces++
    try {
      const jpeg = await this.zoom(photo, a)
      return { ...result, content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from(jpeg).toString('base64') } }] }
    } catch {
      return { ...result, is_error: true, content: 'That piece is outside the photo.' }
    }
  }
}
