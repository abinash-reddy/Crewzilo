import { brand } from '@/config/brand'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000/api/v1'

/** Pagination block returned by list endpoints (`sendPaginated`). */
export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface Paginated<T> {
  items: T[]
  meta: PaginationMeta
}

/** Error thrown for any non-2xx or malformed API response. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | undefined
  readonly details: unknown

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

type Envelope<T> =
  | { success: true; data: T; meta?: PaginationMeta; message?: string }
  | { success: false; error?: { code?: string; message?: string; details?: unknown } }

async function send<T>(path: string, options: RequestInit): Promise<{ data: T; meta?: PaginationMeta; message?: string }> {
  const store = useAuthStore.getState()

  const run = (bearer: string | null) => {
    const headers = new Headers(options.headers)
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json')
    }
    if (bearer) headers.set('Authorization', `Bearer ${bearer}`)
    return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' })
  }

  let res: Response
  try {
    res = await run(store.accessToken)
    if (res.status === 401) {
      const token = await store.refreshAccessToken()
      if (token) res = await run(token)
    }
  } catch {
    throw new ApiError(`Cannot reach the ${brand.name} API. Check that the backend is running.`, 0, 'NETWORK_ERROR')
  }

  const body = (await res.json().catch(() => null)) as Envelope<T> | null

  if (!res.ok || !body || !body.success) {
    const error = body && !body.success ? body.error : undefined
    let fallbackMessage = `Request failed with status ${res.status}`
    if (!body) {
      if (res.status === 404) {
        fallbackMessage =
          'Backend API not found (404). Make sure the backend service is deployed on Render and vercel.json points to its URL.'
      } else if (res.status === 502 || res.status === 503 || res.status === 504) {
        fallbackMessage =
          'The backend server is starting up or temporarily unavailable. Wait a moment and try again.'
      }
    }
    throw new ApiError(
      error?.message || fallbackMessage,
      res.status,
      error?.code,
      error?.details
    )
  }

  return { data: body.data, meta: body.meta, message: body.message }
}

/** Authenticated request returning the envelope's `data`. Retries once after a token refresh. */
export async function authorizedRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  return (await send<T>(path, options)).data
}

/** Authenticated request for list endpoints that also return pagination `meta`. */
export async function authorizedPaginatedRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<Paginated<T>> {
  const { data, meta } = await send<T[]>(path, options)
  return {
    items: data,
    meta: meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 },
  }
}

/** Builds `?a=1&b=2` from defined values only. */
export function toQuery(params: Record<string, string | number | undefined | null> = {}): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/**
 * Authenticated binary download (e.g. execution artifacts). Same token and
 * refresh rules as `authorizedRequest`; returns the Blob and the filename the
 * server chose (Content-Disposition), never a server-side path.
 */
export async function authorizedDownload(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const store = useAuthStore.getState()
  const run = (bearer: string | null) =>
    fetch(`${API_BASE}${path}`, {
      headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
      credentials: 'include',
    })
  let res: Response
  try {
    res = await run(store.accessToken)
    if (res.status === 401) {
      const token = await store.refreshAccessToken()
      if (token) res = await run(token)
    }
  } catch {
    throw new ApiError(`Cannot reach the ${brand.name} API. Check that the backend is running.`, 0, 'NETWORK_ERROR')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null
    throw new ApiError(body?.error?.message || `Download failed with status ${res.status}`, res.status, body?.error?.code)
  }
  const disposition = res.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="([^"]+)"/)
  return { blob: await res.blob(), filename: match ? match[1] : null }
}

/**
 * Authenticated streaming GET (Server-Sent Events). Uses fetch rather than
 * EventSource so the bearer token travels in a header, never in the URL.
 * Same token and refresh rules as `authorizedRequest`.
 */
export async function authorizedStream(path: string, signal: AbortSignal): Promise<Response> {
  const store = useAuthStore.getState()
  const run = (bearer: string | null) =>
    fetch(`${API_BASE}${path}`, {
      headers: { Accept: 'text/event-stream', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      credentials: 'include',
      signal,
    })
  let res: Response
  try {
    res = await run(store.accessToken)
    if (res.status === 401) {
      const token = await store.refreshAccessToken()
      if (token) res = await run(token)
    }
  } catch (err) {
    if (signal.aborted) throw err
    throw new ApiError(`Cannot reach the ${brand.name} API. Check that the backend is running.`, 0, 'NETWORK_ERROR')
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null
    throw new ApiError(body?.error?.message || `Stream failed with status ${res.status}`, res.status, body?.error?.code)
  }
  return res
}
