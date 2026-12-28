import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

interface ProtectedRouteProps {
  children: ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation()
  const { user, accessToken, isBootstrapping } = useAuthStore()

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-ink">
        <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-medium shadow-xs">
          <Loader2 className="h-4 w-4 animate-spin text-forge" />
          Verifying session...
        </div>
      </div>
    )
  }

  if (!user || !accessToken) {
    return <Navigate to="/auth/signin" replace state={{ from: location }} />
  }

  return <>{children}</>
}
