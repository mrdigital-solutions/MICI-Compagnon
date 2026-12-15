import { CalendarCheck2, FileUp } from 'lucide-react'
import { useState } from 'react'
import {
  BackupFormatError,
  db,
  initializeInjectionSchedule,
  parseBackupJson,
  restoreBackup,
  type ParsedBackup,
} from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { useI18n } from '../../i18n'
import { LanguageSwitcher } from '../Common/LanguageSwitcher'
import { SaveError } from '../Common/SaveError'
import type { InjectionSite } from '../../types'
import { getTodayKey } from '../../utils/dateUtils'
import { isOralTreatment, isPresetTreatment } from '../../utils/treatment'
import {
  SecondaryTreatmentFields,
  type SecondaryTreatmentValue,
} from '../Treatment/SecondaryTreatmentFields'
import { TreatmentSelect } from '../Treatment/TreatmentSelect'
import { InjectionSiteSelector } from './InjectionSiteSelector'

interface SetupScheduleModalProps {
  initialTreatmentName?: string
  initialCycleDays?: number
  onDone: () => void
  onCancel?: () => void
  /**
   * Première ouverture : affiche le choix de la langue et le 2e traitement (combothérapie).
   * Désactivé pour « Replanifier », où les Paramètres les gèrent déjà.
   */
  firstLaunch?: boolean
}

export function SetupScheduleModal({
  initialTreatmentName = 'Yuflima 80 mg',
  initialCycleDays = 14,
  onDone,
  onCancel,
  firstLaunch = false,
}: SetupScheduleModalProps) {
  const { t } = useI18n()
  const [treatmentName, setTreatmentName] = useState<string>(initialTreatmentName)
  const [treatmentIsCustom, setTreatmentIsCustom] = useState(
    () => !isPresetTreatment(initialTreatmentName),
  )
  const [nextDate, setNextDate] = useState<string>(getTodayKey())
  const [cycleDays, setCycleDays] = useState<number>(initialCycleDays)
  const [lastSite, setLastSite] = useState<InjectionSite>('ventre_droite')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [secondary, setSecondary] = useState<SecondaryTreatmentValue>({
    name: '',
    isCustom: false,
    cycleDays: 7,
    nextDate: '',
  })

  /** Première ouverture : retrouver ses données depuis une sauvegarde au lieu de tout ressaisir. */
  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Réinitialise le champ pour pouvoir re-sélectionner le même fichier
    e.target.value = ''
    if (!file) return
    setImporting(true)
    setImportError(null)
    let backup: ParsedBackup
    try {
      backup = parseBackupJson(await file.text())
    } catch (err) {
      // Fichier refusé : rien n'a été modifié, la configuration normale continue
      setImportError(
        err instanceof BackupFormatError
          ? t('settings.backup.error', { message: err.message })
          : t('settings.backup.unreadable'),
      )
      setImporting(false)
      return
    }
    try {
      await withSaveTimeout(() => restoreBackup(backup), 30_000)
      // La configuration est déjà faite dans la sauvegarde : l'écran de première ouverture disparaît
      await withSaveTimeout(() => db.settings.update('default', { onboardingCompleted: true }))
      onDone()
    } catch (err) {
      setImportError(t('settings.backup.restoreError', { message: describeSaveError(err) }))
    } finally {
      setImporting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSaveError(null)
    try {
      // Enregistré en premier : générer le calendrier ferme la fenêtre de première ouverture
      const secondaryName = secondary.name.trim()
      if (firstLaunch && secondaryName) {
        await withSaveTimeout(() =>
          db.settings.update('default', {
            secondaryTreatmentName: secondaryName,
            secondaryCycleDays: secondary.cycleDays,
            secondaryNextDate: secondary.nextDate || getTodayKey(),
          }),
        )
      }
      await withSaveTimeout(() =>
        initializeInjectionSchedule({
          treatmentName,
          nextInjectionDate: nextDate,
          cycleDays,
          lastSite: isOralTreatment(treatmentName) ? undefined : lastSite,
        }),
      )
      onDone()
    } catch (err) {
      setSaveError(describeSaveError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-3xl bg-[#FFFCF8]/90 dark:bg-slate-900 border border-amber-200/60 dark:border-slate-800 p-5 shadow-sm">
      {firstLaunch && (
        <div className="mb-4 space-y-3">
          <LanguageSwitcher />
          <p className="text-center text-xs font-semibold text-teal-700 dark:text-teal-300">
            {t('app.slogan')}
          </p>
          <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-900/20 border border-teal-200/70 dark:border-teal-800/50 p-3 space-y-2">
            <div className="flex items-start gap-2.5">
              <FileUp className="w-4 h-4 mt-0.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <div>
                <p className="text-xs font-bold text-teal-900 dark:text-teal-200">
                  {t('setup.import.title')}
                </p>
                <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                  {t('setup.import.text')}
                </p>
              </div>
            </div>
            <label
              className={`block w-full py-2 rounded-xl text-center text-xs font-bold bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-teal-700 dark:text-teal-300 ${
                importing ? 'opacity-60' : 'cursor-pointer hover:bg-teal-50 dark:hover:bg-slate-700'
              }`}
            >
              {importing ? t('setup.import.loading') : t('setup.import.button')}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                disabled={importing}
                className="sr-only"
              />
            </label>
            {importError && (
              <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>
        </div>
      )}
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2.5 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
          <CalendarCheck2 className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t('setup.title')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('setup.subtitle')}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="setup-treatment"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
          >
            {t('treatment.main')}
          </label>
          <TreatmentSelect
            id="setup-treatment"
            value={treatmentName}
            isCustom={treatmentIsCustom}
            onChange={({ name, isCustom, preset }) => {
              setTreatmentName(name)
              setTreatmentIsCustom(isCustom)
              if (preset) setCycleDays(preset.cycleDays)
            }}
            required
          />
        </div>

        {firstLaunch && (
          <SecondaryTreatmentFields
            id="setup-secondary-treatment"
            value={secondary}
            onChange={setSecondary}
          />
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              {isOralTreatment(treatmentName)
                ? t('treatment.nextDose')
                : t('treatment.nextInjection')}
            </label>
            <input
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              {t('treatment.mainCycle')}
            </label>
            <input
              type="number"
              min={1}
              max={120}
              value={cycleDays}
              onChange={(e) => setCycleDays(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
              required
            />
          </div>
        </div>

        {!isOralTreatment(treatmentName) && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {t('setup.lastSite')}
            </label>
            <InjectionSiteSelector value={lastSite} onChange={setLastSite} />
          </div>
        )}

        <SaveError message={saveError} />

        <div className="flex gap-2.5 pt-1">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('common.cancel')}
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors"
          >
            {saving ? t('setup.submitting') : t('setup.submit')}
          </button>
        </div>
      </form>
    </div>
  )
}
