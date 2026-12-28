import { create } from 'zustand'
import { LEARNING_PATHS } from '@/features/resources/data/learningPathData'

const PROGRESS_STORAGE_KEY = 'agentforge_learning_progress_v1'

interface StoredProgress {
  completedModulesByPath: Record<string, string[]>
  completedTutorials: string[]
}

function readStoredProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as StoredProgress
  } catch {
    // ignore
  }
  // Seed illustrative initial progress matching the reference percentages
  const seeded: Record<string, string[]> = {}
  for (const path of LEARNING_PATHS) {
    const count = Math.round(
      (path.initialProgressPct / 100) * path.modules.length
    )
    seeded[path.slug] = path.modules.slice(0, count).map((m) => m.id)
  }
  return {
    completedModulesByPath: seeded,
    completedTutorials: [],
  }
}

function saveProgress(data: StoredProgress) {
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // ignore
  }
}

interface ResourcesStoreState {
  completedModulesByPath: Record<string, string[]>
  completedTutorials: string[]
  toggleModuleComplete: (pathSlug: string, moduleId: string) => void
  toggleTutorialComplete: (tutorialSlug: string) => void
  getPathProgressPct: (pathSlug: string) => number
}

const initial =
  typeof window !== 'undefined'
    ? readStoredProgress()
    : { completedModulesByPath: {}, completedTutorials: [] }

export const useResourcesStore = create<ResourcesStoreState>((set, get) => ({
  completedModulesByPath: initial.completedModulesByPath,
  completedTutorials: initial.completedTutorials,

  toggleModuleComplete: (pathSlug, moduleId) =>
    set((state) => {
      const current = state.completedModulesByPath[pathSlug] ?? []
      const nextList = current.includes(moduleId)
        ? current.filter((id) => id !== moduleId)
        : [...current, moduleId]
      const nextMap = { ...state.completedModulesByPath, [pathSlug]: nextList }
      saveProgress({
        completedModulesByPath: nextMap,
        completedTutorials: state.completedTutorials,
      })
      return { completedModulesByPath: nextMap }
    }),

  toggleTutorialComplete: (tutorialSlug) =>
    set((state) => {
      const nextTutorials = state.completedTutorials.includes(tutorialSlug)
        ? state.completedTutorials.filter((s) => s !== tutorialSlug)
        : [...state.completedTutorials, tutorialSlug]
      saveProgress({
        completedModulesByPath: state.completedModulesByPath,
        completedTutorials: nextTutorials,
      })
      return { completedTutorials: nextTutorials }
    }),

  getPathProgressPct: (pathSlug) => {
    const path = LEARNING_PATHS.find((p) => p.slug === pathSlug)
    if (!path || path.modules.length === 0) return 0
    const completed = get().completedModulesByPath[pathSlug] ?? []
    return Math.round((completed.length / path.modules.length) * 100)
  },
}))
