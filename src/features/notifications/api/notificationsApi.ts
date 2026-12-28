import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authorizedRequest } from '@/features/auth/api/authorizedRequest'

export interface AppNotification {
  id: string
  category: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  title: string
  body: string
  entity_type: string | null
  entity_id: string | null
  is_read: boolean
  created_at: string
}

interface NotificationList {
  notifications: AppNotification[]
  unreadCount: number
}

const KEY = ['notifications']

/** The signed-in person's latest 50 notifications, refreshed every minute. */
export function useNotifications() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => authorizedRequest<NotificationList>('/notifications'),
    refetchInterval: 60_000,
    retry: false,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    /** One notification, or all of them when no id is given. */
    mutationFn: (id?: string) =>
      id
        ? authorizedRequest(`/notifications/${id}/read`, { method: 'PATCH' })
        : authorizedRequest('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

/** Where a notification leads, or null when there is nothing to open. */
export function notificationLink(n: Pick<AppNotification, 'entity_type' | 'entity_id'>): string | null {
  if (n.entity_type === 'execution' && n.entity_id) return `/app/runs/${n.entity_id}`
  if (n.entity_type === 'team' || n.entity_type === 'workspace') return '/app/teams'
  return null
}
