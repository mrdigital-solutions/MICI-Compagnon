import { useState } from 'react'
import { Check, Download, ExternalLink, Smartphone, X } from 'lucide-react'
import { CONTACT_EMAIL } from '../../config/support'
import { useI18n } from '../../i18n'
import { RichText } from '../Common/RichText'
import { exportAllDataToJson } from '../../db/database'
import { getTodayKey } from '../../utils/dateUtils'
import { saveBlob } from '../../utils/native'
import { PLAY_STORE_URL } from '../../utils/platform'
import type { PlayMigrationAnswer } from '../../utils/playMigration'
import { trackEvent } from '../../utils/analytics'

interface PlayMigrationBubbleProps {
  onAnswer: (answer: PlayMigrationAnswer) => void
}

/**
 * Bulle du site web : l'appli est sur Google Play. Trois étapes : sauvegarder ici,
 * installer l'appli, restaurer la sauvegarde dans l'appli. Quand elle s'affiche est décidé par PromoBubbles.
 */
export function PlayMigrationBubble({ onAnswer }: PlayMigrationBubbleProps) {
  const { t } = useI18n()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(false)

  async function handleSave() {
    try {
      const json = await exportAllDataToJson()
      await saveBlob(
        new Blob([json], { type: 'application/json' }),
        t('settings.backup.fileName', { date: getTodayKey() }),
      )
      setSaved(true)
      setError(false)
      trackEvent('bubble-play-backup', 'Bulle Google Play : sauvegarde')
    } catch {
      setError(true)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('playBubble.title')}
        className="w-full max-w-sm my-auto rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800/50 p-4 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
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

        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{t('playBubble.text')}</p>

        <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
          <li className="space-y-1.5">
            <p>
              <span className="font-bold">1.</span> {t('playBubble.step1')}
            </p>
            <button
              type="button"
              onClick={() => void handleSave()}
              className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                saved
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70'
              }`}
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              {t(saved ? 'playBubble.saved' : 'playBubble.save')}
            </button>
            {error && <p className="text-[11px] text-rose-600">{t('playBubble.saveError')}</p>}
          </li>
          <li className="space-y-1.5">
            <p>
              <span className="font-bold">2.</span> {t('playBubble.step2')}
            </p>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('bubble-play-click', 'Bulle Google Play : clic')}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white text-xs font-bold shadow-xs transition-all"
            >
              {t('playBubble.install')}
              <ExternalLink className="w-3 h-3" />
            </a>
          </li>
          <li>
            <span className="font-bold">3.</span> {t('playBubble.step3')}
          </li>
        </ol>

        <p className="text-[11px] leading-relaxed rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200 px-3 py-2">
          <RichText text={t('playBubble.donors')} />{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="block mt-0.5 font-semibold underline">
            {CONTACT_EMAIL}
          </a>
        </p>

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
