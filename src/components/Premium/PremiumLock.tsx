import type { ReactNode } from 'react'
import { Crown, Lock } from 'lucide-react'
import { useI18n } from '../../i18n'
import { FREE_HISTORY_DAYS, openPaywall, type PremiumFeature } from '../../utils/premium'

/**
 * Encart d'une fonction Premium. Avec `preview`, la fonction reste visible derrière,
 * floutée, et l'encart s'affiche au milieu (donne envie de voir ce qu'il y a derrière).
 */
export function PremiumLock({
  feature,
  text,
  compact = false,
  preview,
}: {
  feature: PremiumFeature
  /** Texte à la place de la description de la fonction */
  text?: string
  compact?: boolean
  /** Aperçu affiché flouté derrière l'encart */
  preview?: ReactNode
}) {
  const { t } = useI18n()

  const card = (
    <div
      className={`rounded-2xl border border-amber-300/60 dark:border-amber-700/40 text-center ${
        preview
          ? 'w-full max-w-xs bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm shadow-[0_12px_36px_rgba(180,83,9,0.18)] p-4'
          : `bg-gradient-to-br from-amber-50/90 to-orange-50/70 dark:from-amber-950/20 dark:to-slate-900 ${compact ? 'p-4' : 'p-6'}`
      }`}
    >
      <div className="mx-auto w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
        <Lock className="w-5 h-5" />
      </div>
      <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
        {t('premium.locked')}
      </p>
      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{t(`premium.feature.${feature}`)}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
        {text ?? t(`premium.feature.${feature}.desc`, { days: FREE_HISTORY_DAYS })}
      </p>
      <button
        type="button"
        onClick={() => openPaywall(feature)}
        className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold shadow-sm shadow-amber-500/30"
      >
        <Crown className="w-4 h-4" />
        {t('premium.discover')}
      </button>
    </div>
  )

  if (!preview) return card

  return (
    <div className="relative min-h-[300px] rounded-3xl overflow-hidden">
      <div aria-hidden="true" inert className="pointer-events-none select-none blur-[3px] opacity-90">
        {preview}
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-4 bg-white/15 dark:bg-slate-950/25">
        {card}
      </div>
    </div>
  )
}

/** Petit badge « Premium » à côté d'un bouton verrouillé. */
export function PremiumBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950">
      <Crown className="w-2.5 h-2.5" />
      Premium
    </span>
  )
}
