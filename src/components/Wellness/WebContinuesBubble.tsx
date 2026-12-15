import { CheckCircle2, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { PLAY_STORE_URL } from '../../utils/platform'
import { RichText } from '../Common/RichText'

interface WebContinuesBubbleProps {
  device: 'apple' | 'computer'
  onClose: () => void
}

/** iPhone, iPad et ordinateur : l'appli est sortie sur Android, mais rien ne change ici. */
export function WebContinuesBubble({ device, onClose }: WebContinuesBubbleProps) {
  const { t } = useI18n()

  return (
    <div className="fixed bottom-4 right-4 sm:right-5 w-[calc(100%-2rem)] sm:w-96 z-50">
      <div
        role="dialog"
        aria-label={t('webContinues.title')}
        className="rounded-3xl bg-[#FFFCF8]/95 dark:bg-slate-900/95 backdrop-blur-xl border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-sm font-extrabold text-teal-950 dark:text-teal-200">
              {t('webContinues.title')}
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
          <RichText text={t(device === 'apple' ? 'webContinues.apple' : 'webContinues.computer')} />
        </p>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <RichText text={t('webContinues.backup')} />
        </p>
        {device === 'computer' && (
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-xs font-semibold text-teal-700 dark:text-teal-300 underline"
          >
            {t('webContinues.link')}
          </a>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
        >
          {t('todayEvents.ok')}
        </button>
      </div>
    </div>
  )
}
