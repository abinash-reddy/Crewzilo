import type { SavedPlaygroundSession } from '@/features/playground/types/playgroundTypes'

const SESSIONS_STORAGE_KEY = 'agentforge_playground_sessions_v1'

export const sessionStorageService = {
  listSessions(): SavedPlaygroundSession[] {
    try {
      const raw = window.localStorage.getItem(SESSIONS_STORAGE_KEY)
      if (!raw) return []
      return JSON.parse(raw) as SavedPlaygroundSession[]
    } catch {
      return []
    }
  },

  saveAll(sessions: SavedPlaygroundSession[]): void {
    try {
      window.localStorage.setItem(
        SESSIONS_STORAGE_KEY,
        JSON.stringify(sessions)
      )
    } catch {
      // ignore storage quota errors
    }
  },
}
