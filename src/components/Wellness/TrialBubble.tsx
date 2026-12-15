import { Crown, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { TRIAL_DAYS, trialDaysLeft, type PremiumFeature } from '../../utils/premium'
import type { TrialNotice } from '../../utils/trialNotices'

/** Fonctions qui se floutent à la fin de l'essai (dans l'ordre de la fenêtre Premium). */
const LOCKED_FEATURES: PremiumFeature[] = [
  'labImport',
  'labCharts',
  'reportPdf',
  'history',
  'foodTriggers',
  'appointments',
  'notes',
]

interface TrialBubbleProps {
  notice: TrialNotice
  /** Utilisait déjà l'application web quand tout y était gratuit : message adapté */
  existing?: boolean
  /** Ouvre la fenêtre Premium */
  onPremium: () => void
  onClose: () => void
}

/**
 * Messages de l'essai gratuit de 10 jours : bienvenue (tout est ouvert), rappel avant la fin,
 * et fin de l'essai. Quand ils s'affichent est décidé par PromoBubbles.
 */
export function TrialBubble({ notice, existing = false, onPremium, onClose }: TrialBubbleProps) {
  const { t, tn } = useI18n()
  const daysLeft = trialDaysLeft()
  const title = t(notice === 'welcome' && existing ? 'trial.existing.title' : `trial.${notice}.title`, {
    days: TRIAL_DAYS,
  })

  return (
    <div className="fixed inset-0 z-50 flex bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm m-auto rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-amber-200/80 dark:border-amber-800/50 p-4 shadow-[0_12px_36px_rgba(180,83,9,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
                {title}
              </p>
              {notice === 'welcome' && (
                <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  {t(existing ? 'trial.existing.subtitle' : 'trial.welcome.subtitle', { days: TRIAL_DAYS })}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notice === 'welcome' && (
          <>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {t(existing ? 'trial.existing.text' : 'trial.welcome.text', { days: TRIAL_DAYS })}
            </p>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {LOCKED_FEATURES.map((id) => (
                <li key={id} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  {t(`premium.feature.${id}`)}
                </li>
              ))}
            </ul>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('trial.welcome.after')}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-bold shadow-md shadow-teal-600/25"
            >
              {t('trial.welcome.button')}
            </button>
          </>
        )}

        {notice === 'ending' && (
          <>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {tn('trial.ending.text', Math.max(1, daysLeft))}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPremium}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold"
              >
                {t('trial.seePremium')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
              >
                {t('trial.later')}
              </button>
            </div>
          </>
        )}

        {notice === 'ended' && (
          <>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {t('trial.ended.text')}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPremium}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold"
              >
                {t('trial.seePremium')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
              >
                {t('trial.close')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
