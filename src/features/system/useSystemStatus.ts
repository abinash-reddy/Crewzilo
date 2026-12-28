import { useQuery } from '@tanstack/react-query'
import { ApiError, authorizedRequest } from '@/features/auth/api/authorizedRequest'

interface HealthResponse {
  db: 'online' | 'offline'
  queue: 'online' | 'offline'
  cardano: 'live' | 'simulation'
  dependencies: {
    aiEngine: { status: string }
    executionQueue: { status: 'up' | 'degraded' | 'down'; reason: string | null }
    cardano: { network: string }
  }
}

export interface ServiceStatus {
  id: 'api' | 'queue' | 'engine' | 'cardano'
  label: string
  ok: boolean
  detail: string
}

export interface SystemStatus {
  /** null until the first answer arrives. */
  ready: boolean | null
  services: ServiceStatus[]
  /** What to tell someone who is about to run an agent, or null. */
  problem: string | null
}

export function describeHealth(
  health: HealthResponse | undefined,
  failed: boolean,
  errorStatus?: number
): SystemStatus {
  if (!health) {
    if (!failed) return { ready: null, services: [], problem: null }
    if (errorStatus === 404) {
      return {
        ready: false,
        services: [{ id: 'api', label: 'API', ok: false, detail: 'Not deployed (404)' }],
        problem:
          'Backend API is not deployed or unreachable (404). Deploy the backend on Render (render.yaml) and verify the rewrite URL in vercel.json.',
      }
    }
    if (errorStatus === 502 || errorStatus === 503 || errorStatus === 504) {
      return {
        ready: false,
        services: [{ id: 'api', label: 'API', ok: false, detail: 'Starting up' }],
        problem:
          'The backend server is waking up or temporarily unavailable. Wait a moment and try again.',
      }
    }
    return {
      ready: false,
      services: [{ id: 'api', label: 'API', ok: false, detail: 'Not responding' }],
      problem: 'The server is not responding. Check that the API is running, then try again.',
    }
  }
  const queue = health.dependencies.executionQueue
  const engineOk = health.dependencies.aiEngine.status === 'connected'
  const services: ServiceStatus[] = [
    { id: 'api', label: 'API', ok: health.db === 'online', detail: health.db === 'online' ? 'Online' : 'Database offline' },
    { id: 'queue', label: 'Run queue', ok: queue.status === 'up', detail: queue.status === 'up' ? 'Accepting runs' : (queue.reason ?? 'Offline') },
    { id: 'engine', label: 'AI engine', ok: engineOk, detail: engineOk ? 'Connected' : 'Offline' },
    {
      id: 'cardano',
      label: `Cardano ${health.dependencies.cardano.network}`,
      ok: true,
      detail: health.cardano === 'live' ? 'On-chain payments on' : 'Simulation',
    },
  ]
  const problem = !engineOk
    ? 'The AI engine is offline, so agents cannot answer right now. Start it with "npm run dev:all".'
    : queue.status !== 'up'
      ? (queue.reason ?? 'The run queue is offline, so new runs will wait.')
      : null
  return { ready: services.every((s) => s.ok), services, problem }
}

/** Health of the parts a run depends on, refreshed every 30 seconds. */
export function useSystemStatus(): SystemStatus {
  const query = useQuery({
    queryKey: ['system-health'],
    queryFn: () => authorizedRequest<HealthResponse>('/health'),
    refetchInterval: 30_000,
    retry: false,
  })
  const errorStatus = query.error instanceof ApiError ? query.error.status : undefined
  return describeHealth(query.data, query.isError, errorStatus)
}
