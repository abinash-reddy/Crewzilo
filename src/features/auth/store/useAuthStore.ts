import { create } from 'zustand'
import { authApi } from '@/features/auth/api/authApi'
import type { AuthUser, DevMailPreview } from '@/features/auth/types/authTypes'

interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  sessionId: string | null
  isBootstrapping: boolean
  isLoading: boolean
  error: string | null
  bootstrapSession: () => Promise<void>
  login: (identifier: string, password: string) => Promise<void>
  register: (payload: {
    fullName: string
    username: string
    email: string
    password: string
    passwordConfirmation: string
  }) => Promise<{ user: AuthUser; devMailPreview: DevMailPreview | null }>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
  refreshAccessToken: () => Promise<string | null>
  setVerifiedUser: (user: AuthUser) => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // Access token is kept strictly in memory (never in localStorage)
  accessToken: null,
  user: null,
  sessionId: null,
  isBootstrapping: true,
  isLoading: false,
  error: null,

  bootstrapSession: async () => {
    set({ isBootstrapping: true })
    try {
      const data = await authApi.refresh()
      set({
        accessToken: data.accessToken,
        user: data.user,
        sessionId: data.sessionId,
        isBootstrapping: false,
      })
    } catch {
      set({
        accessToken: null,
        user: null,
        sessionId: null,
        isBootstrapping: false,
      })
    }
  },

  login: async (identifier, password) => {
    set({ isLoading: true, error: null })
    try {
      const data = await authApi.login({ identifier, password })
      set({
        accessToken: data.accessToken,
        user: data.user,
        sessionId: data.sessionId,
        isLoading: false,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in failed'
      set({ isLoading: false, error: message })
      throw err
    }
  },

  register: async (payload) => {
    set({ isLoading: true, error: null })
    try {
      const data = await authApi.register(payload)
      set({ isLoading: false })
      return data
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed'
      set({ isLoading: false, error: message })
      throw err
    }
  },

  refreshAccessToken: async () => {
    try {
      const data = await authApi.refresh()
      set({
        accessToken: data.accessToken,
        user: data.user,
        sessionId: data.sessionId,
      })
      return data.accessToken
    } catch {
      set({ accessToken: null, user: null, sessionId: null })
      return null
    }
  },

  logout: async () => {
    const token = get().accessToken
    try {
      await authApi.logout(token)
    } catch {
      // Clear local session state even if network fails
    } finally {
      set({ accessToken: null, user: null, sessionId: null, error: null })
    }
  },

  logoutAll: async () => {
    const token = get().accessToken
    if (token) {
      await authApi.logoutAll(token).catch(() => undefined)
    }
    set({ accessToken: null, user: null, sessionId: null, error: null })
  },

  setVerifiedUser: (user) => {
    if (get().user?.id === user.id) {
      set({ user })
    }
  },

  clearError: () => set({ error: null }),
}))
