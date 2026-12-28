import { useAuthStore } from '@/features/auth/store/useAuthStore'

/**
 * Whether the signed-in user holds a permission. For choosing what to show
 * only: the API makes the real decision on every request.
 */
export function usePermission(code: string): boolean {
  return useAuthStore((s) => s.user?.permissions.includes(code) ?? false)
}
