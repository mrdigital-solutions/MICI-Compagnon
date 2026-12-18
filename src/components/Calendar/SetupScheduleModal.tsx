import { RoleField, RouteField, InfusionFields } from '../Treatment/CareFields'
import { readCare, type Care } from '../../utils/care'
import { HIGHLIGHTS_ID } from '../../config/releaseHighlights'
import { HealthProfile } from '../HealthProfile'
import { cleanProfiles } from '../../utils/profile'
import { CalendarCheck2, FileUp, ArrowLeft, ArrowRight } from 'lucide-react'
import { useState, useRef, useLayoutEffect } from 'react'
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
import { isPresetTreatment } from '../../utils/treatment'
import {
  SecondaryRoute,
  SecondaryTreatmentFields,
  type SecondaryTreatmentValue,
} from '../Treatment/SecondaryTreatmentFields'
import { TreatmentSelect } from '../Treatment/TreatmentSelect'
import { InjectionSiteSelector } from './InjectionSiteSelector'

interface SetupScheduleModalProps {
  initialCare?: Care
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
  initialCare,
  initialTreatmentName = 'Yuflima 80 mg',
  initialCycleDays = 14,
  onDone,
  onCancel,
  firstLaunch = false,
}: SetupScheduleModalProps) {
  const { t, language } = useI18n()
  const l = (fr: string, en: string) => (language === 'fr' ? fr : en)
  const [step, go] = useState(firstLaunch ? 1 : 3)
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (firstLaunch) {
      frame.current?.scrollTo(0, 0)
      frame.current?.focus({ preventScroll: true })
    }
  }, [step, firstLaunch])
  const primary =
    'flex justify-center items-center gap-2 w-full bg-teal-700 text-white rounded-2xl py-3 text-sm font-bold disabled:opacity-50 hover:bg-teal-800'

  const [care, setCare] = useState(() => readCare(initialCare, initialTreatmentName))
  const iv = care.route === 'infusion'
  const pen = care.route === 'injection'
  const [ids, setIds] = useState(() => cleanProfiles([]))
  const [treatmentName, setTreatmentName] = useState<string>(firstLaunch ? '' : initialTreatmentName)
  const [treatmentIsCustom, setTreatmentIsCustom] = useState(
    () => !firstLaunch && !isPresetTreatment(initialTreatmentName),
  )
  const [nextDate, setNextDate] = useState<string>(iv ? '' : getTodayKey())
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
      for (const row of backup.settings) row.seenHighlights = HIGHLIGHTS_ID
      await withSaveTimeout(() => restoreBackup(backup), 30_000)
      // La configuration est déjà faite dans la sauvegarde : l'écran de première ouverture disparaît
      await withSaveTimeout(() =>
        db.settings.update('default', { onboardingCompleted: true, seenHighlights: HIGHLIGHTS_ID }),
      )
      onDone()
    } catch (err) {
      setImportError(t('settings.backup.restoreError', { message: describeSaveError(err) }))
    } finally {
      setImporting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!treatmentName.trim() || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      // Enregistré en premier : générer le calendrier ferme la fenêtre de première ouverture
      const secondaryName = secondary.name.trim()
      if (firstLaunch && secondary.care && !secondaryName)
        throw new Error(l('Complétez le deuxième traitement.', 'Complete the second treatment.'))
      if (firstLaunch && secondaryName) {
        await withSaveTimeout(() =>
          db.settings.update('default', {
            secondaryCare: secondary.care,
            secondaryTreatmentName: secondaryName,
            secondaryCycleDays: secondary.cycleDays,
            secondaryNextDate: secondary.nextDate || getTodayKey(),
          }),
        )
      }
      await withSaveTimeout(() =>
        initializeInjectionSchedule({
          care: readCare(care, treatmentName),
          profiles: firstLaunch ? ids : undefined,
          treatmentName,
          nextInjectionDate: nextDate,
          cycleDays,
          lastSite: !pen ? undefined : lastSite,
        }),
      )
      onDone()
    } catch (err) {
      setSaveError(describeSaveError(err))
    } finally {
      setSaving(false)
    }
  }

  const routeField = (
    <RouteField
      care={care}
      select={(route) => {
        if (route === care.route) return
        setCare({ ...care, route })
        setNextDate(route === 'infusion' ? '' : getTodayKey())
        setTreatmentName('')
        setTreatmentIsCustom(false)
        setCycleDays(0)
      }}
    />
  )
  return (
    <div
      ref={frame}
      tabIndex={-1}
      role={firstLaunch ? 'dialog' : undefined}
      aria-modal={firstLaunch || undefined}
      aria-label={firstLaunch ? l('Première ouverture', 'First launch') : undefined}
      className={
        'rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-4 sm:p-5 shadow-sm outline-none ' +
        (firstLaunch ? 'max-h-[92dvh] overflow-y-auto overscroll-contain' : '')
      }
    >
      {firstLaunch && (
        <div className="flex items-center gap-3 mb-4">
          {step > 1 && (
            <button
              type="button"
              disabled={saving}
              aria-label={l('Retour', 'Back')}
              className="bg-teal-50 text-teal-800 rounded-xl p-2"
              onClick={() => go(step - 1)}
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <span className="text-xs font-bold text-teal-700 dark:text-teal-300" aria-live="polite">
            {l('Étape', 'Step')} {step} / 3
          </span>
          <div className="flex gap-1.5 flex-1">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={
                  'h-1.5 rounded-full flex-1 ' +
                  (n <= step ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-700')
                }
              />
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <div className="text-center rounded-2xl bg-gradient-to-b from-teal-50 dark:from-teal-950 pt-2">
            <img src="./logo-round.png" alt="" className="w-14 h-14 rounded-full mx-auto mb-1 shadow-sm" />
            <h2 className="font-extrabold text-xl">
              {l('Bienvenue dans', 'Welcome to')}
              <span className="block text-2xl text-teal-700 dark:text-teal-300">MICI Compagnon</span>
            </h2>
          </div>
          <p className="text-center text-xs font-semibold text-teal-700 dark:text-teal-300">
            {t('app.slogan')}
          </p>
          <LanguageSwitcher />
          {routeField}
          <SecondaryRoute value={secondary} onChange={setSecondary} />
          <button type="button" className={primary} disabled={importing} onClick={() => go(2)}>
            {l('Commencer', 'Get started')}
            <ArrowRight size={17} />
          </button>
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
      {step === 2 && (
        <div className="space-y-3">
          <h2 className="text-xl font-extrabold">{l('Mon profil santé', 'Health profile')}</h2>
          <RoleField care={care} change={setCare} />
          <HealthProfile ids={ids} change={setIds} inline cards />
          <div className="grid grid-cols-2 gap-2 sticky bottom-0 bg-white dark:bg-slate-900 rounded-2xl">
            {' '}
            <button
              type="button"
              className="w-full text-xs font-semibold text-slate-600 dark:text-slate-300 py-2"
              onClick={() => {
                setIds([])
                go(3)
              }}
            >
              {l('Passer cette étape', 'Skip this step')}
            </button>{' '}
            <button className={primary} type="button" onClick={() => go(3)}>
              {l('Continuer', 'Continue')}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
      {step === 3 && (
        <>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <CalendarCheck2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {firstLaunch ? l('Mon traitement', 'My treatment') : t('setup.title')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('setup.subtitle')}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {routeField}
            <div>
              <label
                htmlFor="setup-treatment"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
              >
                {t('treatment.main')}
              </label>
              <TreatmentSelect
                route={care.route}
                id="setup-treatment"
                value={treatmentName}
                isCustom={treatmentIsCustom}
                onChange={({ name, isCustom, preset }) => {
                  setTreatmentName(name)
                  setTreatmentIsCustom(isCustom)
                  if (preset && !iv) setCycleDays(preset.cycleDays)
                }}
                required
              />
            </div>

            {(!firstLaunch || !!treatmentName.trim()) && (
              <>
                {iv && (
                  <InfusionFields care={care} change={setCare} days={cycleDays} setDays={setCycleDays} />
                )}
                <div className="grid grid-cols-1 min-[370px]:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      {iv
                        ? l('Prochaine perfusion', 'Next infusion')
                        : !pen
                          ? t('treatment.nextDose')
                          : t('treatment.nextInjection')}
                    </label>
                    <input
                      type="date"
                      aria-label={iv ? l('Prochaine perfusion', 'Next infusion') : undefined}
                      value={nextDate}
                      onChange={(e) => setNextDate(e.target.value)}
                      className="min-w-0 w-full px-2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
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
                      value={cycleDays || ''}
                      onChange={(e) => setCycleDays(Number(e.target.value))}
                      className="min-w-0 w-full px-2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                </div>

                {pen && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      {t('setup.lastSite')}
                    </label>
                    <InjectionSiteSelector value={lastSite} onChange={setLastSite} />
                  </div>
                )}
                {firstLaunch && (
                  <SecondaryTreatmentFields
                    id="setup-secondary-treatment"
                    value={secondary}
                    onChange={setSecondary}
                  />
                )}
              </>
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
                disabled={saving || !treatmentName.trim()}
                className="flex-1 py-3 rounded-xl disabled:opacity-50 bg-teal-700 hover:bg-teal-700 text-white text-sm font-semibold transition-colors"
              >
                {saving
                  ? t('setup.submitting')
                  : firstLaunch
                    ? l('Découvrir mon application', 'Explore my app')
                    : t('setup.submit')}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
