import type {
  AuthSessionPayload,
  AuthUser,
  DevMailPreview,
  RegisterResponsePayload,
} from '@/features/auth/types/authTypes'

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000/api/v1'

function getCsrfCookie(): string | null {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('af_csrf_token='))
  return match ? decodeURIComponent(match.split('=')[1] ?? '') : null
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string | null
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const csrf = getCsrfCookie()
  if (csrf) {
    headers.set('X-CSRF-Token', csrf)
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  }).catch(() => {
    // The browser only says "Failed to fetch"; say what it means.
    throw new Error('The server is not responding. Check that it is running, then try again.')
  })

  const body = (await res.json().catch(() => null)) as
    | {
        success: true
        data: T
        message?: string
      }
    | {
        success: false
        error?: { code?: string; message?: string }
      }
    | null

  if (!res.ok || !body || !body.success) {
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
    const message =
      (body && !body.success && body.error?.message) || fallbackMessage
    const err = new Error(message) as Error & { status?: number; code?: string }
    err.status = res.status
    err.code = body && !body.success ? body.error?.code : undefined
    throw err
  }

  return body.data
}

let inflightRefresh: Promise<AuthSessionPayload> | null = null

async function refreshWithRetry(): Promise<AuthSessionPayload> {
  try {
    return await requestJson<AuthSessionPayload>('/auth/refresh', { method: 'POST' })
  } catch (err) {
    // Another tab rotated the token a moment ago; the browser now holds the
    // newer cookie, so one retry succeeds without revoking the session.
    if ((err as { code?: string }).code === 'REFRESH_TOKEN_SUPERSEDED') {
      await new Promise((resolve) => setTimeout(resolve, 150))
      return requestJson<AuthSessionPayload>('/auth/refresh', { method: 'POST' })
    }
    throw err
  }
}

export const authApi = {
  register(payload: {
    fullName: string
    username: string
    email: string
    password: string
    passwordConfirmation: string
  }) {
    return requestJson<RegisterResponsePayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  login(payload: { identifier: string; password: string }) {
    return requestJson<AuthSessionPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  /**
   * Single-flight refresh: concurrent callers (StrictMode double effects,
   * parallel 401 retries) share one request. Refresh tokens rotate on every
   * use, so sending the same token twice would look like token theft.
   */
  refresh() {
    if (!inflightRefresh) {
      inflightRefresh = refreshWithRetry().finally(() => {
        inflightRefresh = null
      })
    }
    return inflightRefresh
  },

  logout(accessToken?: string | null) {
    return requestJson<{ loggedOut: boolean }>(
      '/auth/logout',
      { method: 'POST' },
      accessToken
    )
  },

  logoutAll(accessToken: string) {
    return requestJson<{ loggedOutAll: boolean }>(
      '/auth/logout-all',
      { method: 'POST' },
      accessToken
    )
  },

  me(accessToken: string) {
    return requestJson<{ user: AuthUser; sessionId: string }>(
      '/auth/me',
      { method: 'GET' },
      accessToken
    )
  },

  verifyEmail(token: string) {
    return requestJson<{ user: AuthUser }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
  },

  resendVerification(email: string) {
    return requestJson<{ devMailPreview: DevMailPreview | null }>(
      '/auth/resend-verification',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    )
  },

  forgotPassword(email: string) {
    return requestJson<{ devMailPreview: DevMailPreview | null }>(
      '/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    )
  },

  resetPassword(payload: {
    token: string
    newPassword: string
    passwordConfirmation: string
  }) {
    return requestJson<{ reset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}
