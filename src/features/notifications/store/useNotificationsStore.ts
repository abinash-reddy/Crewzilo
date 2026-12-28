import { create } from 'zustand'
import {
  INITIAL_ACTIVITY_FEED,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CENTER_ALERTS,
  INITIAL_NOTIFICATION_PREFS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SYSTEM_UPDATES,
} from '@/features/notifications/data/mockNotificationsData'
import type {
  AnnouncementItem,
  CenterAlertItem,
  NotificationItem,
  NotificationPreferencesState,
  SystemUpdateItem,
} from '@/features/notifications/types/notificationTypes'

const STORAGE_KEY = 'agentforge_notifications_v1'

interface PersistedNotificationsState {
  notifications: NotificationItem[]
  alerts: CenterAlertItem[]
  updates: SystemUpdateItem[]
  announcements: AnnouncementItem[]
  preferences: NotificationPreferencesState
}

function loadInitial(): PersistedNotificationsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedNotificationsState>
      if (
        Array.isArray(parsed.notifications) &&
        Array.isArray(parsed.alerts) &&
        Array.isArray(parsed.updates) &&
        Array.isArray(parsed.announcements) &&
        parsed.preferences
      ) {
        return parsed as PersistedNotificationsState
      }
    }
  } catch {
    // Fallback
  }
  return {
    notifications: INITIAL_NOTIFICATIONS,
    alerts: INITIAL_CENTER_ALERTS,
    updates: INITIAL_SYSTEM_UPDATES,
    announcements: INITIAL_ANNOUNCEMENTS,
    preferences: INITIAL_NOTIFICATION_PREFS,
  }
}

function persist(state: PersistedNotificationsState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

interface NotificationsStore extends PersistedNotificationsState {
  activityFeed: typeof INITIAL_ACTIVITY_FEED
  markRead: (id: string, read: boolean) => void
  markAllRead: () => void
  bulkMarkRead: (ids: string[]) => void
  archiveNotification: (id: string) => void
  bulkArchive: (ids: string[]) => void
  deleteNotification: (id: string) => void
  bulkDelete: (ids: string[]) => void
  acknowledgeAlert: (id: string) => void
  resolveAlert: (id: string) => void
  archiveAlert: (id: string) => void
  markUpdateRead: (id: string) => void
  upsertAnnouncement: (
    item: Omit<AnnouncementItem, 'id' | 'read'>,
    existingId?: string
  ) => void
  deleteAnnouncement: (id: string) => void
  toggleCategoryPref: (
    key: keyof NotificationPreferencesState['categories']
  ) => void
  toggleChannelPref: (
    key: keyof NotificationPreferencesState['channels']
  ) => void
  savePreferences: (prefs: NotificationPreferencesState) => void
  resetPreferences: () => void
}

const initial = loadInitial()

export const useNotificationsStore = create<NotificationsStore>((set, get) => ({
  ...initial,
  activityFeed: INITIAL_ACTIVITY_FEED,

  markRead: (id, read) => {
    const s = get()
    const next = s.notifications.map((n) =>
      n.id === id ? { ...n, read } : n
    )
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  markAllRead: () => {
    const s = get()
    const next = s.notifications.map((n) => ({ ...n, read: true }))
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  bulkMarkRead: (ids) => {
    const s = get()
    const next = s.notifications.map((n) =>
      ids.includes(n.id) ? { ...n, read: true } : n
    )
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  archiveNotification: (id) => {
    const s = get()
    const next = s.notifications.map((n) =>
      n.id === id ? { ...n, archived: true } : n
    )
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  bulkArchive: (ids) => {
    const s = get()
    const next = s.notifications.map((n) =>
      ids.includes(n.id) ? { ...n, archived: true } : n
    )
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  deleteNotification: (id) => {
    const s = get()
    const next = s.notifications.filter((n) => n.id !== id)
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  bulkDelete: (ids) => {
    const s = get()
    const next = s.notifications.filter((n) => !ids.includes(n.id))
    persist({ ...s, notifications: next })
    set({ notifications: next })
  },

  acknowledgeAlert: (id) => {
    const s = get()
    const next = s.alerts.map((a) =>
      a.id === id ? { ...a, status: 'Acknowledged' as const } : a
    )
    persist({ ...s, alerts: next })
    set({ alerts: next })
  },

  resolveAlert: (id) => {
    const s = get()
    const next = s.alerts.map((a) =>
      a.id === id ? { ...a, status: 'Resolved' as const } : a
    )
    persist({ ...s, alerts: next })
    set({ alerts: next })
  },

  archiveAlert: (id) => {
    const s = get()
    const next = s.alerts.map((a) =>
      a.id === id ? { ...a, status: 'Archived' as const } : a
    )
    persist({ ...s, alerts: next })
    set({ alerts: next })
  },

  markUpdateRead: (id) => {
    const s = get()
    const next = s.updates.map((u) =>
      u.id === id ? { ...u, read: true } : u
    )
    persist({ ...s, updates: next })
    set({ updates: next })
  },

  upsertAnnouncement: (item, existingId) => {
    const s = get()
    const next = existingId
      ? s.announcements.map((a) =>
          a.id === existingId ? { ...a, ...item } : a
        )
      : [{ ...item, id: `ANN-${Date.now()}`, read: false }, ...s.announcements]
    persist({ ...s, announcements: next })
    set({ announcements: next })
  },

  deleteAnnouncement: (id) => {
    const s = get()
    const next = s.announcements.filter((a) => a.id !== id)
    persist({ ...s, announcements: next })
    set({ announcements: next })
  },

  toggleCategoryPref: (key) => {
    const s = get()
    const nextPrefs: NotificationPreferencesState = {
      ...s.preferences,
      categories: {
        ...s.preferences.categories,
        [key]: !s.preferences.categories[key],
      },
    }
    persist({ ...s, preferences: nextPrefs })
    set({ preferences: nextPrefs })
  },

  toggleChannelPref: (key) => {
    const s = get()
    const nextPrefs: NotificationPreferencesState = {
      ...s.preferences,
      channels: {
        ...s.preferences.channels,
        [key]: !s.preferences.channels[key],
      },
    }
    persist({ ...s, preferences: nextPrefs })
    set({ preferences: nextPrefs })
  },

  savePreferences: (preferences) => {
    const s = get()
    persist({ ...s, preferences })
    set({ preferences })
  },

  resetPreferences: () => {
    const s = get()
    persist({ ...s, preferences: INITIAL_NOTIFICATION_PREFS })
    set({ preferences: INITIAL_NOTIFICATION_PREFS })
  },
}))
