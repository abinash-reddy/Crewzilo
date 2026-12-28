import { create } from 'zustand'
import {
  INITIAL_DEMO_ACCOUNT,
  INITIAL_DEMO_API_KEYS,
  INITIAL_DEMO_INTEGRATIONS,
  INITIAL_DEMO_PREFERENCES,
  INITIAL_DEMO_PRIVACY,
  INITIAL_DEMO_PROFILE,
  INITIAL_DEMO_SECURITY,
} from '@/features/settings/data/mockSettingsData'
import type {
  DemoAccountInfo,
  DemoApiKey,
  DemoIntegration,
  DemoPlanId,
  DemoPreferences,
  DemoPrivacySettings,
  DemoProfile,
  DemoSecurityState,
} from '@/features/settings/types/settingsTypes'

const STORAGE_KEY = 'agentforge_profile_settings_v1'

interface PersistedSettingsState {
  profile: DemoProfile
  account: DemoAccountInfo
  security: DemoSecurityState
  preferences: DemoPreferences
  integrations: DemoIntegration[]
  currentPlan: DemoPlanId
  apiKeys: DemoApiKey[]
  privacy: DemoPrivacySettings
}

function loadInitial(): PersistedSettingsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSettingsState>
      if (
        parsed.profile &&
        parsed.account &&
        parsed.security &&
        parsed.preferences &&
        Array.isArray(parsed.integrations) &&
        parsed.currentPlan &&
        Array.isArray(parsed.apiKeys) &&
        parsed.privacy
      ) {
        return parsed as PersistedSettingsState
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return {
    profile: INITIAL_DEMO_PROFILE,
    account: INITIAL_DEMO_ACCOUNT,
    security: INITIAL_DEMO_SECURITY,
    preferences: INITIAL_DEMO_PREFERENCES,
    integrations: INITIAL_DEMO_INTEGRATIONS,
    currentPlan: 'pro',
    apiKeys: INITIAL_DEMO_API_KEYS,
    privacy: INITIAL_DEMO_PRIVACY,
  }
}

function persist(state: PersistedSettingsState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota errors
  }
}

interface SettingsStore extends PersistedSettingsState {
  saveProfile: (profile: DemoProfile) => void
  resetProfile: () => void
  saveAccount: (account: DemoAccountInfo) => void
  resetAccount: () => void
  simulatePasswordChange: () => void
  toggleTwoFactor: () => void
  terminateSession: (sessionId: string) => void
  savePreferences: (preferences: DemoPreferences) => void
  toggleIntegration: (id: string) => void
  selectPlan: (planId: DemoPlanId) => void
  createDemoApiKey: (
    name: string,
    environment: DemoApiKey['environment'],
    scopes: string[]
  ) => void
  updateApiKeyScopes: (id: string, scopes: string[]) => void
  revokeApiKey: (id: string) => void
  savePrivacy: (privacy: DemoPrivacySettings) => void
  setAccountStatus: (status: DemoAccountInfo['status']) => void
}

const initial = loadInitial()

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...initial,

  saveProfile: (profile) => {
    set((state) => {
      const next: PersistedSettingsState = { ...state, profile }
      persist(next)
      return { profile }
    })
  },

  resetProfile: () => {
    set((state) => {
      const next: PersistedSettingsState = {
        ...state,
        profile: INITIAL_DEMO_PROFILE,
      }
      persist(next)
      return { profile: INITIAL_DEMO_PROFILE }
    })
  },

  saveAccount: (account) => {
    set((state) => {
      const next: PersistedSettingsState = { ...state, account }
      persist(next)
      return { account }
    })
  },

  resetAccount: () => {
    set((state) => {
      const next: PersistedSettingsState = {
        ...state,
        account: INITIAL_DEMO_ACCOUNT,
      }
      persist(next)
      return { account: INITIAL_DEMO_ACCOUNT }
    })
  },

  simulatePasswordChange: () => {
    set((state) => {
      const security: DemoSecurityState = {
        ...state.security,
        lastPasswordChangeLabel: 'Updated just now (demo simulation)',
      }
      const next: PersistedSettingsState = { ...state, security }
      persist(next)
      return { security }
    })
  },

  toggleTwoFactor: () => {
    set((state) => {
      const security: DemoSecurityState = {
        ...state.security,
        twoFactorEnabled: !state.security.twoFactorEnabled,
      }
      const next: PersistedSettingsState = { ...state, security }
      persist(next)
      return { security }
    })
  },

  terminateSession: (sessionId) => {
    set((state) => {
      const security: DemoSecurityState = {
        ...state.security,
        sessions: state.security.sessions.filter((s) => s.id !== sessionId),
      }
      const next: PersistedSettingsState = { ...state, security }
      persist(next)
      return { security }
    })
  },

  savePreferences: (preferences) => {
    set((state) => {
      const next: PersistedSettingsState = { ...state, preferences }
      persist(next)
      return { preferences }
    })
  },

  toggleIntegration: (id) => {
    set((state) => {
      const integrations = state.integrations.map((item) => {
        if (item.id !== id) return item
        const nextConnected = !item.connected
        return {
          ...item,
          connected: nextConnected,
          connectedAccountPlaceholder: nextConnected
            ? `${item.name.toLowerCase()}-demo@example.invalid`
            : '',
          lastSynced: nextConnected ? 'Just now (demo)' : 'Not connected',
        }
      })
      const next: PersistedSettingsState = { ...state, integrations }
      persist(next)
      return { integrations }
    })
  },

  selectPlan: (currentPlan) => {
    set((state) => {
      const next: PersistedSettingsState = { ...state, currentPlan }
      persist(next)
      return { currentPlan }
    })
  },

  createDemoApiKey: (name, environment, scopes) => {
    const suffix = Math.random().toString(36).slice(2, 6)
    const prefix =
      environment === 'Production'
        ? 'sk_live_demo_'
        : environment === 'Development'
          ? 'sk_dev_demo_'
          : 'sk_test_demo_'
    const created: DemoApiKey = {
      id: `key-${Date.now()}`,
      name,
      maskedValue: `${prefix}••••••${suffix}`,
      environment,
      scopes,
      createdAt: 'Just now',
      lastUsed: 'Never',
      status: 'Active',
    }
    const apiKeys = [created, ...get().apiKeys]
    set((state) => {
      const next: PersistedSettingsState = { ...state, apiKeys }
      persist(next)
      return { apiKeys }
    })
  },

  updateApiKeyScopes: (id, scopes) => {
    set((state) => {
      const apiKeys = state.apiKeys.map((k) => (k.id === id ? { ...k, scopes } : k))
      const next: PersistedSettingsState = { ...state, apiKeys }
      persist(next)
      return { apiKeys }
    })
  },

  revokeApiKey: (id) => {
    set((state) => {
      const apiKeys = state.apiKeys.map((k) =>
        k.id === id ? { ...k, status: 'Revoked' as const } : k
      )
      const next: PersistedSettingsState = { ...state, apiKeys }
      persist(next)
      return { apiKeys }
    })
  },

  savePrivacy: (privacy) => {
    set((state) => {
      const next: PersistedSettingsState = { ...state, privacy }
      persist(next)
      return { privacy }
    })
  },

  setAccountStatus: (status) => {
    set((state) => {
      const account = { ...state.account, status }
      const next: PersistedSettingsState = { ...state, account }
      persist(next)
      return { account }
    })
  },
}))
