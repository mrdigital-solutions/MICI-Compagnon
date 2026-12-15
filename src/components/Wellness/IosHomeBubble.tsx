import { Share, Smartphone, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { trackEvent } from '../../utils/analytics'
import type { IosHomeAnswer } from '../../utils/iosHome'
import { BackupButton } from '../Common/BackupButton'
import { RichText } from '../Common/RichText'

interface IosHomeBubbleProps {
  onAnswer: (answer: IosHomeAnswer) => void
}

/**
 * iPhone et iPad, dans Safari : l'appli est sortie sur Android seulement, ici on garde
 * l'application web, installée sur l'écran d'accueil pour ne pas perdre ses données.
 */
export function IosHomeBubble({ onAnswer }: IosHomeBubbleProps) {
  const { t } = useI18n()
  // Le dessin du bouton Partager se place juste après son nom
  const [beforeIcon, afterIcon] = t('iosHome.step2').split('{icon}')

  return (
    <div className="fixed inset-0 z-50 flex bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('iosHome.title')}
        className="w-full max-w-sm m-auto rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-teal-950 dark:text-teal-200">
                {t('iosHome.title')}
              </p>
              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {t('iosHome.subtitle')}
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
          <RichText text={t('iosHome.text')} />
        </p>
        <p className="text-xs leading-relaxed rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200 px-3 py-2">
          <RichText text={t('iosHome.why')} />
        </p>

        <ol className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <li className="space-y-1.5">
            <p>
              <span className="font-bold">1.</span> {t('iosHome.step1')}
            </p>
            <BackupButton onSaved={() => trackEvent('ios-home-backup', 'iPhone : sauvegarde')} />
          </li>
          <li>
            <span className="font-bold">2.</span> <RichText text={beforeIcon} />
            <Share className="inline w-4 h-4 -mt-1 text-teal-700 dark:text-teal-300" aria-hidden />
            <RichText text={afterIcon ?? ''} />
          </li>
          <li>
            <span className="font-bold">3.</span> <RichText text={t('iosHome.step3')} />
          </li>
        </ol>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {t('iosHome.after')}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAnswer('done')}
            className="flex-1 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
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
