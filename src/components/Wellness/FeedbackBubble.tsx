import { ExternalLink, MessageCircle, X } from 'lucide-react'
import { FEEDBACK_URL } from '../../config/support'
import { useI18n } from '../../i18n'
import type { BubbleAnswer } from '../../utils/bubbleSchedule'
import { trackEvent } from '../../utils/analytics'

interface FeedbackBubbleProps {
  onAnswer: (answer: BubbleAnswer) => void
}

/** Bulle qui demande un retour d'expérience (ouvre Messenger avec la page de l'appli). */
export function FeedbackBubble({ onAnswer }: FeedbackBubbleProps) {
  const { t } = useI18n()

  return (
    <div className="fixed bottom-4 right-4 sm:right-5 w-[calc(100%-2rem)] sm:w-96 z-50">
      <div
        role="dialog"
        aria-label={t('feedbackBubble.title')}
        className="rounded-3xl bg-[#FFFCF8]/95 dark:bg-slate-900/95 backdrop-blur-xl border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
                {t('feedbackBubble.title')}
              </p>
              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {t('feedbackBubble.subtitle')}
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
          {t('feedbackBubble.text')}
        </p>

        <div className="flex items-center gap-2">
          <a
            href={FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent('bubble-feedback-click', 'Bulle avis : clic')
              onAnswer('accepted')
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {t('feedbackBubble.button')}
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => onAnswer('later')}
            className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
          >
            {t('feedbackBubble.later')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onAnswer('never')}
          className="w-full text-center text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          {t('feedbackBubble.never')}
        </button>
      </div>
    </div>
  )
}
