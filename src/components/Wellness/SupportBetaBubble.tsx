import { Coffee, ExternalLink, X } from 'lucide-react'
import { DONATION_URL } from '../../config/support'
import { useI18n } from '../../i18n'
import type { BubbleAnswer, BubbleTrigger } from '../../utils/bubbleSchedule'
import { trackEvent } from '../../utils/analytics'
import { RichText } from '../Common/RichText'

interface SupportBetaBubbleProps {
  /** `moment` : proposée juste après une action utile, avec un message adapté */
  variant: BubbleTrigger
  onAnswer: (answer: BubbleAnswer) => void
}

/** Bulle de soutien (don Ko-fi). Quand elle s'affiche est décidé par PromoBubbles. */
export function SupportBetaBubble({ variant, onAnswer }: SupportBetaBubbleProps) {
  const { t } = useI18n()

  if (!DONATION_URL) return null

  return (
    <div className="fixed bottom-4 right-4 sm:right-5 w-[calc(100%-2rem)] sm:w-96 z-50">
      <div
        role="dialog"
        aria-label={t('supportBubble.title')}
        className="rounded-3xl bg-[#FFFCF8]/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-200/80 dark:border-amber-800/50 p-4 shadow-[0_12px_36px_rgba(180,83,9,0.14)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                {t('supportBubble.title')}
              </p>
              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {t('supportBubble.subtitle')}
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
            text={t(variant === 'moment' ? 'supportBubble.textMoment' : 'supportBubble.text')}
          />
        </p>

        <div className="flex items-center gap-2">
          <a
            href={DONATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent('bubble-support-click', 'Bulle soutien : clic')
              onAnswer('accepted')
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold shadow-xs transition-all"
          >
            <Coffee className="w-3.5 h-3.5" />
            {t('supportBubble.button')}
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => onAnswer('later')}
            className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200/70"
          >
            {t('supportBubble.later')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onAnswer('never')}
          className="w-full text-center text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          {t('supportBubble.never')}
        </button>
      </div>
    </div>
  )
}
