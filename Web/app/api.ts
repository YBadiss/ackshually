// The Ackshually server (Server/), which keeps the accounts, games, books and answers. Only this program talks to it:
// browsers never see its tokens.

const base = (process.env.API_URL ?? 'http://127.0.0.1:3002').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** The server's stable name for the problem (`wrong_code`…), when it has one. */
    readonly code: string | undefined,
    readonly params: Record<string, string | number>,
    message: string,
  ) {
    super(message)
  }
}

export interface ApiRequest {
  method?: string
  json?: unknown
  token?: string
  /** The visitor's address: the server limits attempts to sign in per address. */
  ip?: string
  headers?: Record<string, string>
  body?: BodyInit
  signal?: AbortSignal
}

/** The reply, whatever its status; a server that can't be reached is an `ApiError` 503. */
export async function apiFetch(path: string, r: ApiRequest = {}): Promise<Response> {
  const headers = new Headers(r.headers)
  if (r.token) headers.set('authorization', `Bearer ${r.token}`)
  if (r.ip) headers.set('x-forwarded-for', r.ip)
  if (r.json !== undefined) headers.set('content-type', 'application/json')
  try {
    return await fetch(base + path, {
      method: r.method ?? (r.json === undefined ? 'GET' : 'POST'),
      headers,
      body: r.json === undefined ? r.body : JSON.stringify(r.json),
      signal: r.signal,
      ...(r.body instanceof ReadableStream ? { duplex: 'half' } : {}),
    })
  } catch (e) {
    if (r.signal?.aborted) throw e
    throw new ApiError(503, 'unreachable', {}, String(e))
  }
}

export async function api<T>(path: string, r: ApiRequest = {}): Promise<T> {
  const res = await apiFetch(path, r)
  if (!res.ok) throw await apiError(res)
  return (await res.json()) as T
}

export async function apiError(res: Response): Promise<ApiError> {
  const { error } = ((await res.json().catch(() => ({}))) ?? {}) as { error?: { code?: string; params?: Record<string, string | number>; message?: string } }
  return new ApiError(res.status, error?.code, error?.params ?? {}, error?.message ?? `The server answered ${res.status}`)
}
