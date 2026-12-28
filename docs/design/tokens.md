# AgentForge Design System Tokens

Keep fonts (**Bricolage Grotesque**, **Instrument Sans**, **JetBrains Mono**) and the forest-green direction. Make dark mode the default; light mode is a full equal.

## Colour Tokens (WCAG AA 4.5:1 checked)

| Token | Dark: "Night forest" (default) | Light: "Paper forest" | Use |
| --- | --- | --- | --- |
| `--bg` | `#06110C` | `#F6F4EC` | Page background |
| `--surface-1` | `#0B1A13` | `#FFFFFF` | Cards |
| `--surface-2` | `#10241B` | `#EFEDE3` | Raised panels, table headers |
| `--border` | `#1F3D30` | `#DAD6C8` | Hairlines, dividers |
| `--text` | `#EAF4EE` (17.1) | `#0A1F16` (15.6) | Body and headings |
| `--text-2` | `#A7BDB0` (9.7) | `#3F5A4C` (6.9) | Secondary text |
| `--text-3` | `#7D998A` (6.2) | `#5B7265` (4.7; not on `--surface-2`) | Captions, timestamps |
| `--brand` | `#22C58B` (`--bg` text on it, 8.6) | `#0B6B47` (white text on it, 6.6) | Primary buttons, links, active nav |
| `--mint` | `#7CF5C4` | `#BFF3DC` (fills only) | Glow, highlights, focus ring |
| `--amber` | `#F7B538` (10.6) | Text `#8A5A00` (5.4), fill `#F7B538` | Money only: prices, earnings, "paid" |
| `--success` | `#3DDC97` (10.9) | `#0B7A4B` (4.9) | Completed runs, confirmed payments |
| `--danger` | `#FF6B6B` (6.9) | `#B3261E` (5.9) | Failures, destructive actions |
| `--info` | `#6CB6FF` (8.9) | `#1D63C4` (5.3) | Pending, informational |

## Visual Rules
- **Amber means money.** Never use it for decoration, so a price always jumps out.
- **One glow per screen.** Hero background: `radial-gradient(60% 50% at 50% 0%, rgba(124,245,196,0.16), transparent)` over `--bg`, plus a 3% SVG noise layer so gradients don't band.
- **Status never relies on colour alone**: always an icon or word too.
- Keep existing chart palette (already contrast-checked).

## Typography
| Role | Font | Size | Line height | Notes |
| --- | --- | --- | --- | --- |
| Hero | Bricolage Grotesque 800 | `clamp(2.75rem, 6vw + 1rem, 5.5rem)` | `1.0` | Letter spacing `-0.03em` |
| H2 | Bricolage Grotesque 700 | `clamp(2rem, 3vw + 1rem, 3.25rem)` | `1.1` | Letter spacing `-0.02em` |
| H3 | Bricolage Grotesque 600 | `1.5rem` | `1.25` | — |
| Body | Instrument Sans 400 | `1rem` app, `1.125rem` landing | `1.6` | Max 68 characters per line |
| Small | Instrument Sans 500 | `0.875rem` | `1.5` | — |
| Code, IDs, tx hashes, prices in tables | JetBrains Mono 400 | `0.8125` to `0.875rem` | `1.5` | `font-variant-numeric: tabular-nums` |

## Spacing & Radius
- 4px grid. Sections: 128px vertical padding on desktop, 64px on mobile; content max-width `1200px`.
- Radius: `8px` inputs, `12px` cards, `20px` feature panels, full pills for badges.

## Motion
- Use `motion` for React; animate only `transform` and `opacity`.
- Timing: 150ms hovers, 250ms menus, 500 to 700ms reveals. Easing: `cubic-bezier(0.22, 1, 0.36, 1)`; stagger words by 50ms.
- Hero headline visible on first paint (only rotating verb and accent words animate: slide up from mask with 8px blur clearing to sharp).
- Section headings: rise 24px and fade in once, when 30% visible.
- Counters count up only for real numbers from the API.
- Typewriter appears only inside the code card showing a real request and response.
- Respect `prefers-reduced-motion`; no scroll-jacking or mobile parallax ever.
- Budget: LCP < 2.5s on a mid-range phone; Lighthouse performance and accessibility >= 90.
