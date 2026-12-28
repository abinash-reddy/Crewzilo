import { authorizedRequest } from '@/features/auth/api/authorizedRequest'

/** GET /config/public: the server's own network and fee settings. */
export interface PublicConfig {
  cardanoNetwork: string
  networkLabel: string
  explorerBaseUrl: string
  platformFeeBps: number
  platformFeePercent: number
  /** 'live' when a chain provider is configured on the server, else 'simulation'. */
  cardanoMode: 'live' | 'simulation'
  testnetAdaInrRate: number
}

export const publicConfigApi = {
  get() {
    return authorizedRequest<PublicConfig>('/config/public')
  },
}
