import { Download, RefreshCw, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { installUpdate, startUpdate, type UpdateState } from '../../utils/appUpdate'

interface UpdateBubbleProps {
  update: UpdateState
  /** « Mettre à jour » : la proposition ne revient plus aujourd'hui */
  onStart: () => void
  /** « Plus tard » ou fermeture */
  onClose: () => void
}

/**
 * Nouvelle version sur Google Play : proposition, téléchargement, redémarrage. Non bloquante, et
 * placée sous les fenêtres ouvertes (z-30) pour ne pas gêner une saisie.
 */
export function UpdateBubble({ update, onStart, onClose }: UpdateBubbleProps) {
  const { t } = useI18n()
  const { status, percent } = update
  if (status === 'none') return null

  const Icon = status === 'ready' ? RefreshCw : Download

  return (
    <div className="fixed bottom-4 right-4 sm:right-5 w-[calc(100%-2rem)] sm:w-96 z-30">
      <div
        role="dialog"
        aria-label={t(`update.${status}.title`)}
        className="rounded-3xl bg-[#FFFCF8]/95 dark:bg-slate-900/95 backdrop-blur-xl border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <p className="text-sm font-extrabold text-teal-950 dark:text-teal-200">
              {t(`update.${status}.title`)}
            </p>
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

        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {t(`update.${status}.text`)}
        </p>

        {status === 'downloading' ? (
          <div
            role="progressbar"
            aria-label={t('update.downloading.title')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-teal-600 transition-[width] motion-reduce:transition-none"
              style={{ width: `${Math.max(5, percent)}%` }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (status === 'ready') {
                  installUpdate()
                  return
                }
                startUpdate()
                onStart()
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
            >
              {t(`update.${status}.button`)}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
            >
              {t('update.later')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
