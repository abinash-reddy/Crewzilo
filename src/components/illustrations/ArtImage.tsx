import { ART, type ArtName } from './art'

/** One piece of the agent artwork. Sized by the caller; reserves its space. */
export function ArtImage({ name, className, eager = false }: { name: ArtName; className?: string; eager?: boolean }) {
  const art = ART[name]
  return (
    <img
      src={art.src}
      width={art.width}
      height={art.height}
      alt=""
      aria-hidden
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  )
}
