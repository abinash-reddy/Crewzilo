import alerts from '@/assets/art/alerts.webp'
import chain from '@/assets/art/chain.webp'
import code from '@/assets/art/code.webp'
import greet from '@/assets/art/greet.webp'
import hero from '@/assets/art/hero.webp'
import hide from '@/assets/art/hide.webp'
import home from '@/assets/art/home.webp'
import insights from '@/assets/art/insights.webp'
import logs from '@/assets/art/logs.webp'
import run from '@/assets/art/run.webp'
import settings from '@/assets/art/settings.webp'
import shield from '@/assets/art/shield.webp'
import studio from '@/assets/art/studio.webp'
import team from '@/assets/art/team.webp'
import wallet from '@/assets/art/wallet.webp'
import workflow from '@/assets/art/workflow.webp'

/**
 * Original 3D artwork of the platform's agents, rendered by
 * scripts/render-art.mjs. Decorative: always used with an empty alt text.
 */
export const ART = {
  alerts: { src: alerts, width: 640, height: 640 },
  chain: { src: chain, width: 900, height: 720 },
  code: { src: code, width: 640, height: 640 },
  greet: { src: greet, width: 760, height: 760 },
  hide: { src: hide, width: 760, height: 760 },
  hero: { src: hero, width: 1200, height: 900 },
  home: { src: home, width: 640, height: 640 },
  insights: { src: insights, width: 640, height: 640 },
  logs: { src: logs, width: 640, height: 640 },
  run: { src: run, width: 640, height: 640 },
  settings: { src: settings, width: 640, height: 640 },
  shield: { src: shield, width: 640, height: 640 },
  studio: { src: studio, width: 640, height: 640 },
  team: { src: team, width: 900, height: 684 },
  wallet: { src: wallet, width: 640, height: 640 },
  workflow: { src: workflow, width: 900, height: 720 },
} as const

export type ArtName = keyof typeof ART
