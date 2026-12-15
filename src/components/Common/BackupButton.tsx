import { useState } from 'react'
import { Check, Download } from 'lucide-react'
import { CONTACT_EMAIL } from '../../config/support'
import { exportAllDataToJson } from '../../db/database'
import { useI18n } from '../../i18n'
import { getTodayKey } from '../../utils/dateUtils'
import { saveBlob } from '../../utils/native'

/** Enregistre le fichier de sauvegarde, et le confirme (ou signale l'échec). */
export function BackupButton({ onSaved }: { onSaved?: () => void }) {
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
      onSaved?.()
    } catch {
      setError(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleSave()}
        className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-colors ${
          saved
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70'
        }`}
      >
        {saved ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        {t(saved ? 'playBubble.saved' : 'playBubble.save')}
      </button>
      {error && (
        <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">
          {t('playBubble.saveError', { email: CONTACT_EMAIL })}
        </p>
      )}
    </>
  )
}
