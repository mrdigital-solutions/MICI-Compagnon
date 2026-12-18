import { RoleField, RouteField, InfusionFields } from '../Treatment/CareFields'
import { readCare } from '../../utils/care'
import { HealthProfile } from '../HealthProfile'
import { profileLabel, cleanProfiles } from '../../utils/profile'
import {
  HeartPulse,
  Pill,
  CalendarDays,
  ChevronDown,
  Database,
  Info,
  Settings2,
  type LucideIcon,
  Bell,
  BellOff,
  Coffee,
  Crown,
  Lock,
  Download,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { APP_VERSION, COPYRIGHT, DONATION_URL, TREATMENT_PRESETS } from '../../config/support'
import { saveBlob } from '../../utils/native'
import { webPremiumEnabled } from '../../utils/webPremium'
import { donationsAllowed, isPlayApp, PRIVACY_URL, webDevice } from '../../utils/platform'
import { openPaywall, premiumEnabled, usePremium, useTrialDaysLeft } from '../../utils/premium'
import { CHANGELOG } from '../../config/changelog'
import {
  BackupFormatError,
  applyInjectionZonesToPlanned,
  applyPensPerDoseToPlanned,
  applyTreatmentToPlanned,
  initializeInjectionSchedule,
  db,
  exportAllDataToJson,
  parseBackupJson,
  restoreBackup,
  updateCycleDaysAndRecalculate,
  type ParsedBackup,
} from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { clearLanguage, useI18n } from '../../i18n'
import {
  INJECTION_ZONE_OPTIONS,
  type AppSettings,
  type InjectionZonePreference,
  type PatientSex,
} from '../../types'
import { trackEvent } from '../../utils/analytics'
import { installUpdate, startUpdate, useAppUpdate } from '../../utils/appUpdate'
import { formatDate, getTodayKey, toDateKey } from '../../utils/dateUtils'
import { isPresetTreatment } from '../../utils/treatment'
import {
  getNotificationPermission,
  isNotificationSupported,
  requestNotificationPermission,
} from '../../utils/notifications'
import {
  canPromptPwaInstall,
  isStandalonePwa,
  promptPwaInstall,
  subscribePwaInstall,
} from '../../utils/pwaInstall'
import { SetupScheduleModal } from '../Calendar/SetupScheduleModal'
import { FeedbackLinks } from '../Common/FeedbackLinks'
import { InstallHelp } from '../Common/InstallHelp'
import { LanguageSwitcher } from '../Common/LanguageSwitcher'
import { RichText } from '../Common/RichText'
import { SecondaryTreatmentFields } from '../Treatment/SecondaryTreatmentFields'
import { TreatmentSelect } from '../Treatment/TreatmentSelect'

function SettingsGroup({
  icon: Icon,
  tone,
  title,
  hint,
  children,
}: {
  icon: LucideIcon
  tone: string
  title: string
  hint: string
  children: React.ReactNode
}) {
  return (
    <details
      name="preferences"
      className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 shadow-sm open:border-teal-300 dark:open:border-teal-700"
      onToggle={(event) => {
        const el = event.currentTarget
        if (el.open)
          requestAnimationFrame(() => {
            if (el.open) el.scrollIntoView({ block: 'start' })
          })
      }}
    >
      <summary className="flex items-center cursor-pointer gap-3 p-3 list-none [&::-webkit-details-marker]:hidden">
        <span className={'p-2.5 rounded-xl shrink-0 ' + tone}>
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-sm">{title}</span>
          <span className="block truncate text-xs mt-0.5 text-slate-500 dark:text-slate-400">{hint}</span>
        </span>
        <ChevronDown size={18} className="text-slate-400 group-open:rotate-180 shrink-0" />
      </summary>
      <div className="border-t border-slate-100 dark:border-slate-800 p-3.5 space-y-3 text-sm">
        {children}
      </div>
    </details>
  )
}
interface SettingsModalProps {
  settings: AppSettings
  onAppointments:()=>void
  onClose: () => void
}

export function SettingsModal({ settings,onAppointments, onClose }: SettingsModalProps) {
  const premium = usePremium()
  const trialDays = useTrialDaysLeft()
  const { language, t, tn } = useI18n()
  const [newDate, setNewDate] = useState('')
  const [care, setCare] = useState(() => readCare(settings.care, settings.treatmentName))
  const iv = care.route === 'infusion'
  const pen = care.route === 'injection'
  const [ids, setIds] = useState(() => cleanProfiles(settings.profiles))
  const [treatmentName, setTreatmentName] = useState(settings.treatmentName)
  const [treatmentIsCustom, setTreatmentIsCustom] = useState(() => !isPresetTreatment(settings.treatmentName))
  const [cycleDays, setCycleDays] = useState(settings.cycleDays)
  const [secondaryTreatmentName, setSecondaryTreatmentName] = useState(settings.secondaryTreatmentName ?? '')
  const [secondaryCare, setSecondaryCare] = useState(() =>
    settings.secondaryTreatmentName
      ? readCare(
          settings.secondaryCare ??
            (TREATMENT_PRESETS.some((p) => p.isInfusion && p.name === settings.secondaryTreatmentName)
              ? { route: 'infusion' }
              : undefined),
          settings.secondaryTreatmentName,
        )
      : undefined,
  )
  const [secondaryIsCustom, setSecondaryIsCustom] = useState(
    () =>
      Boolean(settings.secondaryTreatmentName) && !isPresetTreatment(settings.secondaryTreatmentName ?? ''),
  )
  const [secondaryCycleDays, setSecondaryCycleDays] = useState(settings.secondaryCycleDays ?? 7)
  const [secondaryNextDate, setSecondaryNextDate] = useState(settings.secondaryNextDate ?? '')
  const [penStock, setPenStock] = useState(settings.penStock ?? 2)

  const [reminderDayBefore, setReminderDayBefore] = useState(settings.reminderDayBefore)
  const [reminderSameDay, setReminderSameDay] = useState(settings.reminderSameDay)
  const [reminderHour, setReminderHour] = useState(settings.reminderHour || '09:00')
  const [patientSex, setPatientSex] = useState<PatientSex | ''>(settings.patientSex ?? '')
  const [injectionZones, setInjectionZones] = useState<InjectionZonePreference>(
    settings.injectionZones ?? 'all',
  )
  const [pensPerDose, setPensPerDose] = useState<1 | 2>(settings.pensPerDose ?? 1)
  const [pendingBackup, setPendingBackup] = useState<ParsedBackup | null>(null)
  const [importing, setImporting] = useState(false)
  const [notifStatus, setNotifStatus] = useState<string>(() => getNotificationPermission())
  const [showReschedule, setShowReschedule] = useState(false)
  const [showChangelog, setShowChangelog] = useState(false)
  const update = useAppUpdate()
  const [confirmReset, setConfirmReset] = useState(false)
  const [canInstall, setCanInstall] = useState(() => canPromptPwaInstall())
  const [feedback, setFeedback] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return subscribePwaInstall(() => setCanInstall(canPromptPwaInstall()))
  }, [])

  // Re-read the permission when the user comes back from the browser/phone settings.
  useEffect(() => {
    if (!isNotificationSupported()) return
    const refresh = () => setNotifStatus(getNotificationPermission())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  async function handleSaveSettings() {
    try {
      await saveSettings()
      setFeedback(t('settings.saved'))
      setTimeout(() => setFeedback(null), 2000)
    } catch (err) {
      setFeedback(describeSaveError(err))
    }
  }

  async function saveSettings() {
    if (
      secondaryCare &&
      (!secondaryTreatmentName.trim() ||
        !secondaryNextDate ||
        !Number.isInteger(secondaryCycleDays) ||
        secondaryCycleDays < 1 ||
        secondaryCycleDays > 120)
    )
      throw new Error(
        l(
          'Complétez le deuxième traitement, sa date et son intervalle (1 à 120 jours).',
          'Complete the second treatment, date and interval (1–120 days).',
        ),
      )
    const nextTreatment = treatmentName.trim()
    if (!nextTreatment || !Number.isInteger(cycleDays) || cycleDays < 1 || cycleDays > 120)
      throw new Error(
        l(
          'Choisissez le traitement et un cycle entre 1 et 120 jours.',
          'Select a treatment and a 1–120 day interval.',
        ),
      )
    const updated = readCare(care, nextTreatment)
    if (care.route !== readCare(settings.care, settings.treatmentName).route && !newDate)
      throw new Error(
        l('Indiquez la prochaine date dans Mes traitements.', 'Set the next date under Treatments.'),
      )
    if (newDate) {
      await withSaveTimeout(() =>
        initializeInjectionSchedule({
          care: updated,
          treatmentName: nextTreatment,
          cycleDays,
          nextInjectionDate: newDate,
        }),
      )
      setNewDate('')
    } else {
      if (cycleDays !== settings.cycleDays) {
        await withSaveTimeout(() => updateCycleDaysAndRecalculate(cycleDays))
      }
      if (nextTreatment !== settings.treatmentName) {
        // Met à jour la dose et la rotation des sites des prises encore prévues
        await withSaveTimeout(() => applyTreatmentToPlanned(nextTreatment, updated))
      }
    }
    if (injectionZones !== (settings.injectionZones ?? 'all')) {
      // Recalcule les zones des prises prévues pour respecter le nouveau choix
      await withSaveTimeout(() => applyInjectionZonesToPlanned(injectionZones))
    }
    if (pensPerDose !== (settings.pensPerDose ?? 1)) {
      // 2 stylos par prise : les prises prévues passent à une paire de sites (une injection de chaque côté)
      await withSaveTimeout(() => applyPensPerDoseToPlanned(pensPerDose))
    }
    await withSaveTimeout(() =>
      db.settings.update('default', {
        profiles: ids,
        care: updated,
        treatmentName: nextTreatment,
        secondaryCare,
        secondaryTreatmentName: secondaryTreatmentName.trim() || undefined,
        secondaryCycleDays: secondaryTreatmentName.trim() ? secondaryCycleDays : undefined,
        secondaryNextDate:
          secondaryTreatmentName.trim() && secondaryNextDate
            ? secondaryNextDate
            : secondaryTreatmentName.trim()
              ? getTodayKey()
              : undefined,
        penStock,

        reminderDayBefore,
        reminderSameDay,
        reminderHour,
        patientSex: patientSex || undefined,
      }),
    )
  }

  async function handleEnableNotifications() {
    const result = await requestNotificationPermission()
    setNotifStatus(result)
  }

  async function handleExportJson() {
    const json = await exportAllDataToJson()
    const blob = new Blob([json], { type: 'application/json' })
    await saveBlob(blob, t('settings.backup.fileName', { date: getTodayKey() }))
  }

  /** Étape 1 : lecture et vérification du fichier, sans rien modifier. */
  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Réinitialise le champ pour pouvoir re-sélectionner le même fichier
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      setPendingBackup(parseBackupJson(text))
      setFeedback(null)
    } catch (err) {
      setPendingBackup(null)
      setFeedback(
        err instanceof BackupFormatError
          ? t('settings.backup.error', { message: err.message })
          : t('settings.backup.unreadable'),
      )
    }
  }

  /** Étape 2 : remplacement des données après confirmation explicite. */
  async function handleConfirmRestore() {
    if (!pendingBackup) return
    setImporting(true)
    try {
      await withSaveTimeout(() => restoreBackup(pendingBackup), 30_000)
      setPendingBackup(null)
      setFeedback(t('settings.backup.restored'))
    } catch (err) {
      setFeedback(t('settings.backup.restoreError', { message: describeSaveError(err) }))
    } finally {
      setImporting(false)
    }
  }

  async function handleForceAppUpdate() {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((reg) => reg.unregister()))
    }
    if ('caches' in window) {
      const cacheKeys = await window.caches.keys()
      await Promise.all(cacheKeys.map((key) => window.caches.delete(key)))
    }
    window.location.reload()
  }

  async function handleResetAll() {
    try {
      await withSaveTimeout(() =>
        db.transaction('rw', db.injections, db.dailyEntries, db.labResults, db.settings, async () => {
          await Promise.all([
            db.injections.clear(),
            db.dailyEntries.clear(),
            db.labResults.clear(),
            db.settings.clear(),
          ])
        }),
      )
    } catch (err) {
      setFeedback(describeSaveError(err))
      return
    }
    localStorage.removeItem('mici.bubble.v1')
    clearLanguage()
    window.location.reload()
  }

  const en = language === 'en'
  const l = (fr: string, eng: string) => (en ? eng : fr)
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between shrink-0 px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            <Settings2 size={20} className="inline mr-2 text-teal-600" />
            {t('header.settings')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="min-h-0 p-3 sm:p-4 overflow-y-auto overscroll-contain space-y-2.5 bg-[#f1f8f6] dark:bg-slate-950 text-slate-800 dark:text-slate-100 [scroll-padding-top:12px]">
          {showReschedule ? (
            <SetupScheduleModal
              initialCare={settings.care}
              initialTreatmentName={settings.treatmentName}
              initialCycleDays={settings.cycleDays}
              onDone={onClose}
              onCancel={() => setShowReschedule(false)}
            />
          ) : (
            <>
              <LanguageSwitcher />
              <SettingsGroup
                icon={HeartPulse}
                tone="bg-teal-100 text-teal-800"
                title={l('Mon profil santé', 'Health profile')}
                hint={
                  ids.map((k) => profileLabel(k, en)).join(' · ') ||
                  l('Personnaliser mon journal', 'Personalise my journal')
                }
              >
                <RoleField care={care} change={setCare} />
                <HealthProfile ids={ids} change={setIds} inline />
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {t('settings.sex')}
                  </label>
                  <select
                    value={patientSex}
                    onChange={(e) => setPatientSex(e.target.value as PatientSex | '')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="">{t('settings.sexNone')}</option>
                    <option value="F">{t('settings.female')}</option>
                    <option value="M">{t('settings.male')}</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {t('settings.sexHelp')}
                  </p>
                </div>
              </SettingsGroup>
              <SettingsGroup
                icon={Pill}
                tone="bg-violet-100 text-violet-800"
                title={l('Mes traitements', 'Treatments')}
                hint={treatmentName + ' · ' + cycleDays + l(' j', ' d')}
              >
                {(iv || care.route !== readCare(settings.care, settings.treatmentName).route) && (
                  <label className="block text-xs font-semibold">
                    {iv ? l('Prochaine perfusion', 'Next infusion') : l('Prochaine prise', 'Next dose')}
                    <input
                      type="date"
                      aria-label={
                        iv ? l('Prochaine perfusion', 'Next infusion') : l('Prochaine prise', 'Next dose')
                      }
                      className="block w-full p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                    />
                    <small>
                      {l(
                        'Une nouvelle date remplace les dates prévues. L’historique est conservé.',
                        'A new date replaces planned dates. Past records stay intact.',
                      )}
                    </small>
                  </label>
                )}
                <RouteField
                  care={care}
                  select={(route) => {
                    if (route === care.route) return
                    setNewDate('')
                    setCare({ ...care, route })
                    setTreatmentName('')
                    setTreatmentIsCustom(false)
                    setCycleDays(0)
                  }}
                />
                <div>
                  <label
                    htmlFor="settings-treatment"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    {t('treatment.main')}
                  </label>
                  <TreatmentSelect
                    route={care.route}
                    id="settings-treatment"
                    value={treatmentName}
                    isCustom={treatmentIsCustom}
                    onChange={({ name, isCustom, preset }) => {
                      setTreatmentName(name)
                      setTreatmentIsCustom(isCustom)
                      if (preset && !iv) setCycleDays(preset.cycleDays)
                    }}
                  />
                </div>

                {iv && (
                  <InfusionFields care={care} change={setCare} days={cycleDays} setDays={setCycleDays} />
                )}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {t('treatment.mainCycle')}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={cycleDays || ''}
                      onChange={(e) => setCycleDays(Number(e.target.value))}
                      className="w-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={care.route !== readCare(settings.care, settings.treatmentName).route}
                      onClick={() => setShowReschedule(true)}
                      className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {t('settings.reschedule')}
                    </button>
                  </div>
                </div>
                {pen && (
                  <div>
                    <label
                      htmlFor="settings-injection-zones"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                    >
                      {t('settings.zones')}
                    </label>
                    <select
                      id="settings-injection-zones"
                      value={injectionZones}
                      onChange={(e) => setInjectionZones(e.target.value as InjectionZonePreference)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                    >
                      {INJECTION_ZONE_OPTIONS.map((zone) => (
                        <option key={zone} value={zone}>
                          {t(`zones.${zone}`)}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {t('settings.zonesHelp')}
                    </p>
                  </div>
                )}
                {pen && (
                  <div>
                    <label
                      htmlFor="settings-pens-per-dose"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                    >
                      {t('settings.pensPerDose')}
                    </label>
                    <select
                      id="settings-pens-per-dose"
                      value={pensPerDose}
                      onChange={(e) => setPensPerDose(Number(e.target.value) === 2 ? 2 : 1)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                    >
                      <option value={1}>{t('settings.pensPerDose.1')}</option>
                      <option value={2}>{t('settings.pensPerDose.2')}</option>
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {t('settings.pensPerDoseHelp')}
                    </p>
                  </div>
                )}
                <SecondaryTreatmentFields
                  id="settings-secondary-treatment"
                  value={{
                    care: secondaryCare,
                    name: secondaryTreatmentName,
                    isCustom: secondaryIsCustom,
                    cycleDays: secondaryCycleDays,
                    nextDate: secondaryNextDate,
                  }}
                  onChange={(v) => {
                    setSecondaryCare(v.care)
                    setSecondaryTreatmentName(v.name)
                    setSecondaryIsCustom(v.isCustom)
                    setSecondaryCycleDays(v.cycleDays)
                    setSecondaryNextDate(v.nextDate)
                  }}
                />
              </SettingsGroup>
              <SettingsGroup
                icon={CalendarDays}
                tone="bg-orange-100 text-orange-800"
                title={
                  !pen
                    ? l('Rendez-vous', 'Appointments')
                    : l('Stock et rendez-vous', 'Stock and appointments')
                }
                hint={l('Accès au calendrier', 'Open calendar')}
              >
                {pen && (
                  <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-sm">
                    <span>{t('settings.pens')}</span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={penStock}
                      onChange={(e) => setPenStock(Number(e.target.value))}
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-center"
                    />
                  </label>
                )}
<button type="button" className="w-full p-3 text-sm font-bold rounded-xl bg-teal-50 text-teal-800" onClick={onAppointments}>{l('Gérer les rendez-vous dans le calendrier','Manage appointments in Calendar')} →</button>
<p className="text-xs">{l('Enregistrez vos changements avant de quitter les paramètres.','Save changes before leaving settings.')}</p>
              </SettingsGroup>
              <SettingsGroup
                icon={Bell}
                tone="bg-sky-100 text-sky-800"
                title={t('settings.reminders')}
                hint={
                  [
                    iv && care.week ? l('J-7', '7 days before') : '',
                    reminderDayBefore ? l('La veille', 'Day before') : '',
                    reminderSameDay ? l('Jour J', 'Same day') : '',
                    reminderDayBefore || reminderSameDay || (iv && care.week) ? reminderHour : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || l('Désactivés', 'Off')
                }
              >
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-sm">
                  <span>{t('settings.reminderDayBefore')}</span>
                  <input
                    type="checkbox"
                    checked={reminderDayBefore}
                    onChange={(e) => setReminderDayBefore(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-sm">
                  <span>{t('settings.reminderSameDay')}</span>
                  <input
                    type="checkbox"
                    checked={reminderSameDay}
                    onChange={(e) => setReminderSameDay(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-sm">
                  <span>{t('settings.reminderHour')}</span>
                  <input
                    type="time"
                    value={reminderHour}
                    onChange={(e) => setReminderHour(e.target.value || '09:00')}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                  />
                </label>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(isPlayApp() ? 'settings.remindersHelpApp' : 'settings.remindersHelp')}
                </p>

                {notifStatus === 'granted' ? (
                  <div className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-teal-700 dark:text-teal-300 bg-teal-500/10 text-xs font-semibold">
                    <Bell className="w-4 h-4" />
                    {t('settings.notif.granted')}
                  </div>
                ) : notifStatus === 'denied' ? (
                  <div className="w-full rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-1.5 text-xs text-amber-800 dark:text-amber-200">
                    <p className="flex items-center gap-2 font-semibold">
                      <BellOff className="w-4 h-4 shrink-0" />
                      {t(isPlayApp() ? 'settings.notif.deniedApp' : 'settings.notif.denied')}
                    </p>
                    <p className="leading-relaxed">{t('settings.notif.deniedIntro')}</p>
                    {isPlayApp() ? (
                      <p className="leading-relaxed">
                        <RichText text={t('settings.notif.deniedAndroid')} />
                      </p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                        <li>
                          <RichText text={t('settings.notif.deniedBrowser')} />
                        </li>
                        <li>
                          <RichText text={t('settings.notif.deniedAndroid')} />
                        </li>
                        <li>
                          <RichText text={t('settings.notif.deniedIphone')} />
                        </li>
                      </ul>
                    )}
                    <p className="leading-relaxed">{t('settings.notif.deniedOutro')}</p>
                  </div>
                ) : notifStatus === 'unsupported' ? (
                  <div className="w-full flex items-start gap-2 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                    <BellOff className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t('settings.notif.unsupported')}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-teal-500/40 text-teal-700 dark:text-teal-300 bg-teal-500/10 text-xs font-semibold"
                  >
                    <Bell className="w-4 h-4" />
                    {t('settings.notif.enable')}
                  </button>
                )}
              </SettingsGroup>
              <SettingsGroup
                icon={Database}
                tone="bg-emerald-100 text-emerald-800"
                title={l('Sauvegarde et données', 'Backup and data')}
                hint={l('Exporter ou restaurer une sauvegarde', 'Export or restore a backup')}
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Download className="w-4 h-4" />
                    {t('settings.backup.export')}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Upload className="w-4 h-4" />
                    {t('settings.backup.import')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('settings.backup.help')}
                </p>
                {pendingBackup && (
                  <div className="p-3 rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/80 dark:bg-rose-950/30 space-y-2">
                    <p className="text-xs font-semibold text-rose-900 dark:text-rose-100">
                      {pendingBackup.exportedAt
                        ? t('settings.backup.confirmDated', {
                            date: formatDate(toDateKey(new Date(pendingBackup.exportedAt)), {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            }),
                          })
                        : t('settings.backup.confirm')}
                    </p>
                    <p className="text-[11px] text-rose-800 dark:text-rose-200">
                      {t('settings.backup.content', {
                        injections: pendingBackup.injections.length,
                        days: pendingBackup.dailyEntries.length,
                        labs: pendingBackup.labResults.length,
                      })}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingBackup(null)}
                        className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmRestore}
                        disabled={importing}
                        className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold"
                      >
                        {importing ? t('settings.backup.replacing') : t('settings.backup.replace')}
                      </button>
                    </div>
                  </div>
                )}{' '}
                {/* Reset local data */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('settings.reset')}
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={handleResetAll}
                        className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                      >
                        {t('settings.resetConfirm')}
                      </button>
                    </div>
                  )}
                </div>
              </SettingsGroup>
              <SettingsGroup
                icon={Info}
                tone="bg-indigo-100 text-indigo-800"
                title={l('À propos et aide', 'About and help')}
                hint={l('Nouveautés, confidentialité et contact', 'Updates, privacy and contact')}
              >
                {/* Install PWA button (when not already running standalone) */}
                {!isStandalonePwa() && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {canInstall && webDevice() !== 'android' && (
                      <button
                        type="button"
                        onClick={() => promptPwaInstall()}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-xs transition-colors"
                      >
                        <Smartphone className="w-4 h-4" />
                        {t('settings.install')}
                      </button>
                    )}
                    <InstallHelp />
                  </div>
                )}

                {/* Force PWA cache refresh (preserves IndexedDB data) — inutile dans l'appli Google Play */}
                {!isPlayApp() && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <button
                      type="button"
                      onClick={handleForceAppUpdate}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/70 transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" />
                      {t('settings.forceUpdate')}
                    </button>
                  </div>
                )}
                {/* Confidentialité */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Lock className="w-3.5 h-3.5" />
                    {t('settings.privacy.title')}
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {t('settings.privacy.text')}
                  </p>
                  <a
                    href={PRIVACY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                  >
                    {t('settings.privacy.link')}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {/* Avertissement médical */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t('settings.medical.title')}
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {t('settings.medical.text')}
                  </p>
                </div>

                {/* Changelog / Nouveautés */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {update.status !== 'none' && (
                    <button
                      type="button"
                      disabled={update.status === 'downloading'}
                      onClick={update.status === 'ready' ? installUpdate : startUpdate}
                      className="w-full flex items-center justify-between gap-2 py-2.5 px-3 mb-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-70 text-white text-xs font-bold transition-colors"
                    >
                      <span>{t(`update.${update.status}.title`)}</span>
                      {update.status !== 'downloading' && <span>{t(`update.${update.status}.button`)}</span>}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowChangelog((v) => !v)}
                    className="w-full flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <span>{t('settings.changelog', { version: APP_VERSION })}</span>
                    <span className="text-teal-600 dark:text-teal-400">
                      {showChangelog ? t('settings.hide') : t('settings.show')}
                    </span>
                  </button>
                  {showChangelog && (
                    <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/60 space-y-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {CHANGELOG[language].map((rel) => (
                        <div key={rel.version} className="space-y-1">
                          <p className="font-bold text-slate-800 dark:text-slate-100">
                            {t('settings.version', { version: rel.version })}
                          </p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {rel.items
                              .flatMap((item) => {
                                if (typeof item === 'string') return [item]
                                if ('playOnly' in item) return isPlayApp() ? [item.playOnly] : []
                                return webPremiumEnabled() ? [item.webOnly] : []
                              })
                              .map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Retours et idées */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/60 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-teal-900 dark:text-teal-200">
                      <MessageCircle className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      <p className="text-xs font-bold">{t('settings.feedback.title')}</p>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {t('settings.feedback.text', { version: APP_VERSION })}
                    </p>
                    <FeedbackLinks source="settings" />
                  </div>
                </div>

                {/* Support / Donation card (absente de la version Google Play) */}
                {donationsAllowed() && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/70 dark:from-slate-800/80 dark:to-slate-800 border border-amber-200/60 dark:border-slate-700 p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                        <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <p className="text-xs font-bold">{t('settings.support.title')}</p>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('settings.support.text')}
                      </p>
                      {DONATION_URL ? (
                        <a
                          href={DONATION_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackEvent('settings-support-click', 'Paramètres : soutien')}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors"
                        >
                          <Coffee className="w-4 h-4" />
                          {t('settings.support.button')}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <p className="text-[11px] font-medium text-amber-800/80 dark:text-amber-300/80">
                          {t('settings.support.missing')}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <details className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
                  <summary className="cursor-pointer font-semibold py-2">
                    {language === 'fr' ? 'Crédits audio' : 'Audio credits'}
                  </summary>
                  <p>
                    <a
                      className="underline"
                      href="https://commons.wikimedia.org/wiki/File:Calm_rain.wav"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Calm rain
                    </a>{' '}
                    · Zuvji
                  </p>
                  <p>
                    <a
                      className="underline"
                      href="https://commons.wikimedia.org/wiki/File:Birdsong_morning_01.ogg"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Birdsong morning 01
                    </a>{' '}
                    · Matutinho
                  </p>
                  <p>
                    {language === 'fr'
                      ? 'Extraits filtrés et mis en boucle sous licence '
                      : 'Filtered, looped excerpts licensed under '}
                    <a
                      className="underline"
                      href="https://creativecommons.org/licenses/by-sa/4.0/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      CC BY-SA 4.0
                    </a>
                  </p>
                  <p>
                    {language === 'fr' ? 'Voix guidée : ' : 'Voice guide: '}
                    <a
                      className="underline"
                      href="https://huggingface.co/hexgrad/Kokoro-82M"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Kokoro
                    </a>{' '}
                    (Apache 2.0) ·{' '}
                    <a
                      className="underline"
                      href="https://datashare.ed.ac.uk/handle/10283/2353"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      SIWIS
                    </a>{' '}
                    (CC BY 4.0)
                  </p>
                </details>
              </SettingsGroup>
              {premiumEnabled() && (
                <button
                  type="button"
                  onClick={() => openPaywall('settings')}
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl text-left border border-amber-300/60 dark:border-amber-700/40 bg-gradient-to-br from-amber-50 to-orange-50/70 dark:from-amber-950/25 dark:to-slate-900"
                >
                  <div className="p-2 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shrink-0">
                    <Crown className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{t('premium.title')}</p>
                    <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                      {trialDays > 0
                        ? tn('trial.settingsLine', trialDays)
                        : premium
                          ? t('premium.active')
                          : t('premium.settingsText')}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-bold px-2 py-1 rounded-full ${
                      premium && trialDays === 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-400 text-amber-950'
                    }`}
                  >
                    {trialDays > 0
                      ? t('trial.badge')
                      : premium
                        ? t('premium.settingsActive')
                        : t('premium.discover')}
                  </span>
                </button>
              )}
              <p className="py-2 text-center text-xs text-slate-500">
                {t('app.name')} · v{APP_VERSION} · {COPYRIGHT}
              </p>
            </>
          )}
        </div>
        {!showReschedule && (
          <div className="shrink-0 px-4 py-3 border-t border-slate-100 dark:border-slate-800 space-y-2 pb-[max(12px,env(safe-area-inset-bottom))]">
            {feedback && (
              <p role="status" className="text-center text-xs font-semibold text-teal-600 dark:text-teal-400">
                {feedback}
              </p>
            )}{' '}
            <button
              type="button"
              onClick={handleSaveSettings}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
            >
              {t('settings.save')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
