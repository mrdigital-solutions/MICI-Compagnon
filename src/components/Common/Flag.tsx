import { useId } from 'react'
import type { Language } from '../../i18n'

/** Drapeau dessiné en SVG : les emojis drapeaux s'affichent en lettres sous Windows. */
export function Flag({ language, className = '' }: { language: Language; className?: string }) {
  const id = useId()
  const classes = `shrink-0 rounded-[3px] ring-1 ring-black/10 ${className}`

  if (language === 'fr') {
    return (
      <svg viewBox="0 0 60 40" className={classes} aria-hidden="true">
        <rect width="20" height="40" fill="#002654" />
        <rect x="20" width="20" height="40" fill="#fff" />
        <rect x="40" width="20" height="40" fill="#ce1126" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 60 40" className={classes} aria-hidden="true">
      <clipPath id={id}>
        {/* Décale les diagonales rouges d'un quart à l'autre, comme sur le vrai drapeau */}
        <path d="M30,20 H60 V40 Z M30,20 V40 H0 Z M30,20 H0 V0 Z M30,20 V0 H60 Z" />
      </clipPath>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
      <path
        d="M0,0 L60,40 M60,0 L0,40"
        clipPath={`url(#${id})`}
        stroke="#c8102e"
        strokeWidth="5"
      />
      <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="13" />
      <path d="M30,0 V40 M0,20 H60" stroke="#c8102e" strokeWidth="8" />
    </svg>
  )
}
