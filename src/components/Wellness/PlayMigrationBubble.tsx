import { Smartphone, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { formatDate } from '../../utils/dateUtils'
import { WEB_LAST_DAY, type PlayMigrationAnswer } from '../../utils/playMigration'
import { RichText } from '../Common/RichText'
import { PlayMigrationDonors, PlayMigrationSteps } from './PlayMigrationSteps'

interface PlayMigrationBubbleProps {
  onAnswer: (answer: PlayMigrationAnswer) => void
}

/**
 * Bulle du site web sur Android : la version web s'arrête, l'appli est sur Google Play.
 * Quand elle s'affiche est décidé par PromoBubbles.
 */
export function PlayMigrationBubble({ onAnswer }: PlayMigrationBubbleProps) {
  const { t } = useI18n()

  return (
    <div className="fixed inset-0 z-50 flex bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('playBubble.title')}
        className="w-full max-w-sm m-auto rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-teal-950 dark:text-teal-200">
                {t('playBubble.title')}
              </p>
              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {t('playBubble.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAnswer('later')}
            aria-label={t('common.close')}
            className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <RichText
            text={t('playBubble.text', {
              date: formatDate(WEB_LAST_DAY, { weekday: 'long', day: 'numeric', month: 'long' }),
            })}
          />
        </p>

        <PlayMigrationSteps source="bubble" />
        <PlayMigrationDonors />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAnswer('done')}
            className="flex-1 py-2.5 px-3 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100"
          >
            {t('playBubble.done')}
          </button>
          <button
            type="button"
            onClick={() => onAnswer('later')}
            className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
          >
            {t('playBubble.later')}
          </button>
        </div>
      </div>
    </div>
  )
}
