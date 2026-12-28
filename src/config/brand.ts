/**
 * Single source of truth for product branding (approved decision D1).
 *
 * "Crewzilo" is a made-up word around "crew": a team of agents that works for
 * you. To rename the product, change
 * `name`, `shortName` and `logo.alt` here and the <title> in index.html.
 *
 * Scope: user-facing presentation only. Do not use these values for package
 * names, database identifiers, cookie names, queue keys, domains or integration
 * identifiers; those stay stable regardless of the brand.
 *
 * Status: the palette is "iron, gold and signal" and lives as CSS tokens in
 * src/index.css (--primary, --gold, --signal, ...). These values mirror the
 * light-surface tokens for the few places that need a literal colour (the
 * logo mark, emails). Keep both in sync. `legacyAppColors` is unused history.
 */

export interface BrandColors {
  /** Primary action / accent colour. */
  primary: string
  primaryHover: string
  /** Soft tint of the primary colour for backgrounds and highlights. */
  primarySoft: string
  /** Main text colour. */
  text: string
  mutedText: string
  /** Page and card surfaces. */
  background: string
  surface: string
  border: string
}

export interface BrandConfig {
  /** Display name, e.g. in the navbar, page titles and emails. */
  name: string
  /** Short name for tight spaces (mobile header, favicon alt text). */
  shortName: string
  tagline: string
  description: string
  /** Paths are relative to /public. */
  logo: { mark: string; alt: string }
  supportEmail: string | null
  /** Brand palette on light surfaces (iron on porcelain). */
  colors: BrandColors
  /** Colour meaning "waiting for a person" (approval steps). Used sparingly. */
  attention: { strong: string; soft: string }
  /** Gold: money and the logo spark. Never body text on a light surface. */
  spark: string
  /** Chart series colours in fixed order; mirrors --color-chart-1..6 in index.css. */
  chartPalette: readonly string[]
  /** Legacy violet palette still used by application pages until they migrate. */
  legacyAppColors: BrandColors
}

export const brand: BrandConfig = {
  name: 'Crewzilo',
  shortName: 'Crewzilo',
  tagline: 'Your business. Powered by AI agents.',
  description:
    'Discover, connect, and orchestrate intelligent AI agents that automate your business operations and help your team achieve more.',
  logo: { mark: '/favicon.svg', alt: 'Crewzilo logo' },
  supportEmail: null,
  colors: {
    primary: '#0F1115',
    primaryHover: '#2B2F3A',
    primarySoft: '#E9ECF2',
    text: '#0F1115',
    mutedText: '#4A5060',
    background: '#F3F4F7',
    surface: '#FFFFFF',
    border: '#DDE0E7',
  },
  attention: { strong: '#B4690E', soft: '#FBF0E1' },
  spark: '#F2B233',
  chartPalette: ['#D99A06', '#0F766E', '#3F4554', '#6D28D9', '#BE123C', '#0E7490'],
  legacyAppColors: {
    primary: '#7257E8',
    primaryHover: '#5B42D6',
    primarySoft: '#F1EEFE',
    text: '#161827',
    mutedText: '#64748B',
    background: '#FAFBFD',
    surface: '#FFFFFF',
    border: '#E7EAF2',
  },
}

/** Page title helper so every page formats titles consistently. */
export function pageTitle(page?: string): string {
  return page ? `${page} · ${brand.name}` : brand.name
}
