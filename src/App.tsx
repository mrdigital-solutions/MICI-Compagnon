import {demoAppointments} from './db/database'
import { WhatsNew } from './components/Wellness/WhatsNew'
import { HIGHLIGHTS_ID } from './config/releaseHighlights'
import { Moon, Settings, ShieldAlert, Sun, Bubbles } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import { CalendarTab } from './components/Calendar/CalendarTab'
import { SetupScheduleModal } from './components/Calendar/SetupScheduleModal'
import { EmergencyCardModal } from './components/Emergency/EmergencyCardModal'
import { DailyJournalSheet } from './components/Journal/DailyJournalSheet'
import { JournalTab } from './components/Journal/JournalTab'
import { TopNav } from './components/Layout/TopNav'
import { SettingsModal } from './components/Settings/SettingsModal'
import { BreathingModal } from './components/Wellness/BreathingModal'
import { PromoBubbles } from './components/Wellness/PromoBubbles'
import { WebEndedScreen } from './components/Wellness/WebEndedScreen'
import { TodayEventsBubble, buildTodayEvents } from './components/Wellness/TodayEventsBubble'
import { DbHealthBanner } from './components/Common/DbHealthBanner'
import { InstallBanner } from './components/Common/InstallBanner'
import { DEFAULT_SETTINGS, db, ensureDefaultSettings } from './db/database'
import { quickWrite } from './db/dbHealth'
import { initLanguage, useI18n } from './i18n'
import { displayTreatment } from './i18n/dataLabels'
import type { AppTab } from './types'
import { getTodayKey } from './utils/dateUtils'
import { triggerLocalReminderIfNeeded } from './utils/notifications'
import { webDevice } from './utils/platform'
import { isWebEnded } from './utils/playMigration'
import { usePremium } from './utils/premium'
import { PremiumSheet } from './components/Premium/PremiumSheet'
import { TODAY_SEEN_EVENT, wasSeenToday } from './utils/todayEventsSeen'

// Onglets chargés à la demande : ils embarquent la librairie de graphiques (recharts)
const LabsTab = lazy(() =>
  import('./components/Labs/LabsTab').then((m) => ({ default: m.LabsTab })),
)
const ReportTab = lazy(() =>
  import('./components/Report/ReportTab').then((m) => ({ default: m.ReportTab })),
)

/** Version web sur Android : après la date de fin, seul l'écran de sauvegarde s'affiche. */
export function App() {
  const [ended, setEnded] = useState(() => isWebEnded(webDevice(), Date.now()))
  useEffect(() => {
    // Appli restée ouverte en arrière-plan : vérifié au retour, sans couper une saisie en cours
    const check = () => {
      if (document.visibilityState === 'visible') setEnded(isWebEnded(webDevice(), Date.now()))
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return ended ? <WebEndedScreen /> : <MainApp />
}

function MainApp() {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState<AppTab>('calendar')
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const premium = usePremium()
  const settings = useLiveQuery(() => db.settings.get('default'), [])
  const [closedHighlights,setClosedHighlights]=useState(false)
  const pendingHighlights=Boolean(settings?.onboardingCompleted && settings.seenHighlights!==HIGHLIGHTS_ID && !closedHighlights)
  const plannedResult = useLiveQuery(
    () => db.injections.where('status').equals('planned').sortBy('scheduledDate').then((r) => r[0] ?? null),
    [],
  )

  const nextPlanned=plannedResult??undefined
  useEffect(() => {
    ensureDefaultSettings().catch(() => {})
  }, [])

  // Avant l'affichage : évite de montrer la première ouverture dans la mauvaise langue
  useLayoutEffect(() => {
    if (settings) initLanguage(settings.onboardingCompleted)
  }, [settings])

  const currentSettings = settings ?? DEFAULT_SETTINGS

  // Fenêtre « Aujourd'hui » fermée : nouveau rendu pour laisser passer les bulles suivantes
  const [, setTodaySeenTick] = useState(0)
  useEffect(() => {
    const onSeen = () => setTodaySeenTick((n) => n + 1)
    window.addEventListener(TODAY_SEEN_EVENT, onSeen)
    return () => window.removeEventListener(TODAY_SEEN_EVENT, onSeen)
  }, [])

  // La fenêtre « Aujourd'hui » (injection, rendez-vous…) passe avant les bulles d'avis et de soutien
  const todayKey = getTodayKey()
  const todayEventsPending =
    Boolean(settings?.onboardingCompleted) &&
    !wasSeenToday(todayKey) &&
    buildTodayEvents(currentSettings, nextPlanned, todayKey).length > 0

  useEffect(() => {
    const root = document.documentElement
    if (currentSettings.theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [currentSettings.theme])

  useEffect(() => {
    if (!settings) return
    // Rappels des examens et rendez-vous : fonction Premium
    if(!demoAppointments) void triggerLocalReminderIfNeeded(nextPlanned, settings, new Date(), premium)
    if (!nextPlanned) return
    // Re-vérifie chaque minute pour déclencher le rappel à l'heure choisie si l'app reste ouverte
    const timer = window.setInterval(() => {
      if(!demoAppointments) void triggerLocalReminderIfNeeded(nextPlanned, settings, new Date(), premium)
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [settings, nextPlanned, premium])

  async function toggleTheme() {
    const nextTheme = currentSettings.theme === 'dark' ? 'light' : 'dark'
    await quickWrite(() => db.settings.update('default', { theme: nextTheme }))
  }

  return (
    <div className="min-h-screen pb-12">
      <DbHealthBanner />
      <header className="sticky top-0 z-20 pt-3 px-4">
        <div className="mx-auto max-w-5xl rounded-3xl bg-white/75 dark:bg-slate-900/80 backdrop-blur-xl border border-white/80 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.04)] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="./logo-round.png"
                alt={t('app.name')}
                className="w-10 h-10 rounded-full shadow-sm shrink-0"
              />
              <div>
                <h1 className="text-sm font-bold leading-tight text-slate-900 dark:text-white">
                  {t('app.name')}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  {displayTreatment(currentSettings.treatmentName)} · {t('app.tagline')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:hidden">
              <button
                type="button"
                onClick={() => setBreathingOpen(true)}
                aria-label={t('header.breathing')}
                className="p-2 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
              >
                <Bubbles className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                aria-label={t('header.emergency')}
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              >
                <ShieldAlert className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t('header.theme')}
                className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
              >
                {currentSettings.theme === 'dark' ? (
                  <Sun className="w-5 h-5" />
                ) : (
                  <Moon className="w-5 h-5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t('header.settings')}
                className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          <TopNav activeTab={activeTab} onChange={setActiveTab} />

          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBreathingOpen(true)}
              aria-label={t('header.breathing')}
              title={t('header.breathingTitle')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50/90 dark:bg-sky-950/40 hover:bg-sky-100 transition-colors"
            >
              <Bubbles className="w-4 h-4" />
              {t('header.breathingShort')}
            </button>
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              aria-label={t('header.emergency')}
              title={t('header.emergencyTitle')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100 transition-colors"
            >
              <ShieldAlert className="w-4 h-4" />
              {t('header.emergencyShort')}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('header.theme')}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
            >
              {currentSettings.theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t('header.settings')}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-5">
        <InstallBanner />
        {demoAppointments&&<div className="p-3 text-center bg-amber-100 rounded-xl text-sm text-amber-900">Démo · Données fictives · <a className="underline" href="./">Quitter la démo</a></div>}
        {activeTab === 'calendar' && (
          <CalendarTab
            settings={currentSettings}
            onSelectDay={(dateKey) => setSelectedDayKey(dateKey)}
          />
        )}
        {activeTab === 'journal' && <JournalTab />}
        <Suspense
          fallback={
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t('app.loading')}
            </p>
          }
        >
          {activeTab === 'labs' && <LabsTab />}
          {activeTab === 'report' && <ReportTab />}
        </Suspense>
      </main>

      <DailyJournalSheet
        dateKey={selectedDayKey}
        onClose={() => setSelectedDayKey(null)}
      />

      {settingsOpen && (
        <SettingsModal
          settings={currentSettings}
          onAppointments={()=>{setSettingsOpen(false);setActiveTab('calendar');requestAnimationFrame(()=>document.getElementById('appointments')?.scrollIntoView({block:'start'}))}}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {emergencyOpen && (
        <EmergencyCardModal
          settings={currentSettings}
          onClose={() => setEmergencyOpen(false)}
        />
      )}

      {breathingOpen && (
        <BreathingModal hidden={emergencyOpen} today={settings?.care?.route!=='infusion'&&settings?.care?.route!=='oral'&&nextPlanned?.scheduledDate===todayKey} onCard={()=>setEmergencyOpen(true)} onClose={() => setBreathingOpen(false)} />
      )}

      <PremiumSheet />

      <TodayEventsBubble settings={settings} nextPlanned={nextPlanned} />

      {pendingHighlights && plannedResult!==undefined && !todayEventsPending && !settingsOpen && !breathingOpen && !emergencyOpen && !selectedDayKey && (
        <WhatsNew profiles={settings?.profiles} onClose={()=>setClosedHighlights(true)} onExplore={()=>setBreathingOpen(true)}/>
      )}

      <PromoBubbles
        loaded={Boolean(settings)}
        existingUser={Boolean(settings?.onboardingCompleted)}
        ready={Boolean(settings?.onboardingCompleted)}
        blocked={todayEventsPending || pendingHighlights || breathingOpen || settingsOpen || emergencyOpen}
      />

      {settings && !settings.onboardingCompleted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg my-auto">
            <SetupScheduleModal
              initialTreatmentName={currentSettings.treatmentName}
              initialCycleDays={currentSettings.cycleDays}
              firstLaunch
              onDone={() => {}}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default App
