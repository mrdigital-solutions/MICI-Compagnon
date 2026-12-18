import { useLiveQuery } from 'dexie-react-hooks'
import { DailyDetails } from '../HealthProfile'
import { modulesFor, cleanDetails, type Details } from '../../utils/profile'
import { FREE_HISTORY_DAYS, isWithinFreeHistory, usePremium } from '../../utils/premium'
import { PremiumLock } from '../Premium/PremiumLock'
import { Check, Droplets, Flame, Gauge, Minus, Plus, Scale, Thermometer, Utensils, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { db, upsertDailyEntry } from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { formatNumber, useI18n } from '../../i18n'
import { displayFood, displayTag, storedFood, storedTag } from '../../i18n/dataLabels'
import { SaveError } from '../Common/SaveError'
import {
  CROHN_SIGNS,
  QUICK_TAGS,
  type CrohnSign,
  SUSPECTED_FOOD_PRESETS,
  type DailyEntry,
  type MoodLevel,
  type SleepQuality,
  type StoolConsistency,
} from '../../types'
import { formatDate } from '../../utils/dateUtils'
import { computeHbi } from '../../utils/hbi'

interface DailyJournalFormProps {
  dateKey: string
  onSaved?: () => void
  onClose?: () => void
  isModal?: boolean
}

/** Accepte « 72,5 » ou « 72.5 » ; renvoie undefined si vide ou hors plage plausible. */
function parseWeight(input: string): number | undefined {
  const value = Number(input.trim().replace(',', '.'))
  if (!input.trim() || !Number.isFinite(value) || value < 20 || value > 300) return undefined
  return Math.round(value * 10) / 10
}

const SLIDER_LEVELS = [0, 1, 2, 3, 4, 5] as const

function getSliderColor(value: number): string {
  if (value === 0) return 'bg-emerald-500/30'
  if (value <= 2) return 'bg-amber-400/50'
  if (value === 3) return 'bg-orange-500/60'
  return 'bg-rose-500/70'
}

function getBadgeColor(value: number): string {
  if (value === 0) return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  if (value <= 2) return 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
  if (value === 3) return 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
}

const STOOL_CONSISTENCIES: StoolConsistency[] = ['normale', 'molle', 'liquide', 'dure']
const MOOD_OPTIONS: MoodLevel[] = ['serein', 'moyen', 'anxieux', 'difficile']
const SLEEP_OPTIONS: SleepQuality[] = ['bon', 'moyen', 'mauvais']

/**
 * Journée du journal. Sans Premium, seules les {FREE_HISTORY_DAYS} dernières journées s'affichent :
 * les plus anciennes restent enregistrées (et sauvegardées), simplement masquées.
 */
export function DailyJournalForm(props: DailyJournalFormProps) {
  const { t } = useI18n()
  const premium = usePremium()
  if (!premium && !isWithinFreeHistory(props.dateKey)) {
    return (
      <PremiumLock feature="history" compact text={t('premium.lockedHistory', { days: FREE_HISTORY_DAYS })} />
    )
  }
  return <DailyJournalFormInner {...props} />
}

function DailyJournalFormInner({ dateKey, onSaved, onClose, isModal = false }: DailyJournalFormProps) {
  const { t } = useI18n()
  const journalSettings = useLiveQuery(() => db.settings.get('default'), [])
  const ids = journalSettings ? (journalSettings.profiles ?? []) : undefined
  const parent = journalSettings?.care?.role === 'parent'
  const en = useI18n().language === 'en'
  const modules = modulesFor(ids)
  const [details, setDetails] = useState<Details>({})
  const [previous, setPrevious] = useState<DailyEntry>()
  const [digestivePain, setDigestivePain] = useState(0)
  const [jointPain, setJointPain] = useState(0)
  const [fatigue, setFatigue] = useState(0)
  const [migraine, setMigraine] = useState(0)
  const [feverOrInfection, setFeverOrInfection] = useState(false)
  const [stoolCount, setStoolCount] = useState<number>(1)
  const [stoolConsistency, setStoolConsistency] = useState<StoolConsistency>('normale')
  const [nocturnalStools, setNocturnalStools] = useState(false)
  const [bloodInStools, setBloodInStools] = useState(false)
  const [mood, setMood] = useState<MoodLevel | undefined>(undefined)
  const [sleepQuality, setSleepQuality] = useState<SleepQuality | undefined>(undefined)
  const [waterGlasses, setWaterGlasses] = useState<number>(4)
  const [suspectedFoods, setSuspectedFoods] = useState<string[]>([])
  const [customFood, setCustomFood] = useState('')
  const [weightInput, setWeightInput] = useState('')
  const [crohnSigns, setCrohnSigns] = useState<CrohnSign[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [customTag, setCustomTag] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState(false)

  useEffect(() => {
    let active = true
    db.dailyEntries.get(dateKey).then((entry: DailyEntry | undefined) => {
      if (!active) return
      setPrevious(entry)
      setDetails(cleanDetails(entry?.details))
      if (entry) {
        setDigestivePain(entry.digestivePain)
        setJointPain(entry.jointPain)
        setFatigue(entry.fatigue)
        setMigraine(entry.migraine ?? 0)
        setFeverOrInfection(entry.feverOrInfection)
        setStoolCount(entry.stoolCount ?? 1)
        setStoolConsistency(entry.stoolConsistency ?? 'normale')
        setNocturnalStools(entry.nocturnalStools ?? false)
        setBloodInStools(entry.bloodInStools ?? false)
        setMood(entry.mood)
        setSleepQuality(entry.sleepQuality)
        setWaterGlasses(entry.waterGlasses ?? 4)
        setSuspectedFoods(entry.suspectedFoods ?? [])
        setWeightInput(entry.weightKg !== undefined ? formatNumber(entry.weightKg) : '')
        setCrohnSigns(entry.crohnSigns ?? [])
        setTags(entry.tags ?? [])
        setNotes(entry.notes ?? '')
      } else {
        setDigestivePain(0)
        setJointPain(0)
        setFatigue(0)
        setMigraine(0)
        setFeverOrInfection(false)
        setStoolCount(1)
        setStoolConsistency('normale')
        setNocturnalStools(false)
        setBloodInStools(false)
        setMood(undefined)
        setSleepQuality(undefined)
        setWaterGlasses(4)
        setSuspectedFoods([])
        setWeightInput('')
        setCrohnSigns([])
        setTags([])
        setNotes('')
      }
    })
    return () => {
      active = false
    }
  }, [dateKey])

  function toggleTag(tag: string) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]))
  }

  function handleAddCustomTag() {
    const trimmed = storedTag(customTag)
    if (!trimmed) return
    if (!tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed])
    }
    setCustomTag('')
  }

  function toggleFood(food: string) {
    setSuspectedFoods((prev) => (prev.includes(food) ? prev.filter((f) => f !== food) : [...prev, food]))
  }

  function handleAddCustomFood() {
    const trimmed = storedFood(customFood)
    if (!trimmed) return
    if (!suspectedFoods.includes(trimmed)) {
      setSuspectedFoods((prev) => [...prev, trimmed])
    }
    setCustomFood('')
  }

  function toggleSign(sign: CrohnSign) {
    setCrohnSigns((prev) => (prev.includes(sign) ? prev.filter((s) => s !== sign) : [...prev, sign]))
  }

  const weightKg = parseWeight(weightInput)
  const weightInvalid = weightInput.trim() !== '' && weightKg === undefined
  const hbi = computeHbi({ fatigue, digestivePain, jointPain, stoolCount, stoolConsistency, crohnSigns })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (weightInvalid) return
    setSaving(true)
    setSaveError(null)
    try {
      await withSaveTimeout(() =>
        upsertDailyEntry({
          date: dateKey,
          details: cleanDetails(details),
          digestiveLogged: modules.digestive || (!!previous && previous.digestiveLogged !== false),
          // Sans profil choisi : non précisé, pour que la journée compte si Crohn est choisi plus tard
          crohnLogged: parent
            ? false
            : ids?.length
              ? modules.crohn || previous?.crohnLogged === true
              : previous?.crohnLogged,
          digestivePain,
          jointPain,
          fatigue,
          migraine,
          feverOrInfection,
          stoolCount: modules.digestive ? stoolCount : previous?.stoolCount,
          stoolConsistency: modules.digestive ? stoolConsistency : previous?.stoolConsistency,
          nocturnalStools,
          bloodInStools,
          mood,
          sleepQuality,
          waterGlasses,
          suspectedFoods,
          weightKg,
          crohnSigns,
          tags,
          notes: notes.trim(),
        }),
      )
      setSavedToast(true)
      setTimeout(() => setSavedToast(false), 1800)
      onSaved?.()
      if (isModal) onClose?.()
    } catch (err) {
      setSaveError(describeSaveError(err))
    } finally {
      setSaving(false)
    }
  }

  const allDisplayTags = Array.from(new Set([...QUICK_TAGS, ...tags]))
  const allDisplayFoods = Array.from(new Set([...SUSPECTED_FOOD_PRESETS, ...suspectedFoods]))

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {(parent || journalSettings?.care?.role === 'helper') && (
        <p className="rounded-xl p-3 bg-teal-50 text-teal-900 text-sm">
          {parent
            ? en
              ? 'My child’s journal'
              : 'Journal de mon enfant'
            : en
              ? 'My loved one’s journal'
              : 'Journal de mon proche'}
        </p>
      )}
      {/* Sliders */}
      <div className="space-y-4">
        {[
          {
            label: t('journal.digestivePain'),
            value: digestivePain,
            setter: setDigestivePain,
          },
          {
            label: t('journal.jointPain'),
            value: jointPain,
            setter: setJointPain,
          },
          {
            label: t('journal.fatigue'),
            value: fatigue,
            setter: setFatigue,
          },
          {
            label: t('journal.migraine'),
            value: migraine,
            setter: setMigraine,
          },
        ]
          .filter((_, i) => i !== 0 || modules.digestive)
          .map((item) => (
            <div key={item.label} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${getBadgeColor(item.value)}`}>
                  {item.value}/5 · {t(`journal.level.${SLIDER_LEVELS[item.value] ?? 0}`)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={item.value}
                aria-label={item.label}
                onChange={(e) => item.setter(Number(e.target.value))}
                className={`w-full symptom-slider ${getSliderColor(item.value)}`}
              />
              <div className="flex justify-between text-[10px] text-slate-400 px-1">
                <span>0</span>
                <span>1</span>
                <span>2</span>
                <span>3</span>
                <span>4</span>
                <span>5</span>
              </div>
            </div>
          ))}
      </div>

      <DailyDetails key={dateKey} ids={ids ?? []} value={details} change={setDetails} />
      {modules.digestive && (
        <>
          {/* Transit & Selles */}
          <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t('journal.stools')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStoolCount((c) => Math.max(0, c - 1))}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
                  aria-label={t('journal.fewerStools')}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-sm font-extrabold text-slate-900 dark:text-white">
                  {stoolCount}
                </span>
                <button
                  type="button"
                  onClick={() => setStoolCount((c) => c + 1)}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
                  aria-label={t('journal.moreStools')}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {STOOL_CONSISTENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setStoolConsistency(c)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    stoolConsistency === c
                      ? c === 'liquide'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(`journal.stool.${c}`)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNocturnalStools((v) => !v)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  nocturnalStools
                    ? 'bg-amber-500/15 border-amber-400 text-amber-800 dark:text-amber-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('journal.nocturnalStools')}
              </button>
              <button
                type="button"
                onClick={() => setBloodInStools((v) => !v)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  bloodInStools
                    ? 'bg-rose-500/15 border-rose-400 text-rose-700 dark:text-rose-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('journal.blood')}
              </button>
            </div>
          </div>

          {/* Signes associés (score de Harvey-Bradshaw) */}
          <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
            <div>
              <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t('journal.signs')}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {t('journal.signsHelp')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CROHN_SIGNS.map((sign) => {
                const active = crohnSigns.includes(sign.id)
                return (
                  <button
                    key={sign.id}
                    type="button"
                    title={sign.hint && t(sign.hint)}
                    onClick={() => toggleSign(sign.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-rose-500/15 border-rose-400 text-rose-700 dark:text-rose-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t(`journal.sign.${sign.id}`)}
                  </button>
                )
              })}
            </div>
            {crohnSigns.includes('uveite') && (
              <p className="text-[11px] text-rose-700 dark:text-rose-300">{t('journal.uveitisWarning')}</p>
            )}
          </div>
        </>
      )}
      {/* Poids */}
      <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
        <span className="flex items-center gap-2.5">
          <Scale className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>
            <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t('journal.weight')}
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
              {t('journal.weightHelp')}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          <input
            type="text"
            inputMode="decimal"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="—"
            aria-invalid={weightInvalid}
            className={`w-20 px-2 py-1.5 rounded-lg border bg-white dark:bg-slate-900 text-sm font-semibold text-center text-slate-900 dark:text-white ${
              weightInvalid ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
            }`}
          />
          <span className="text-sm text-slate-500 dark:text-slate-400">kg</span>
        </span>
      </label>
      {weightInvalid && (
        <p className="-mt-3 text-[11px] text-rose-600 dark:text-rose-400">{t('journal.weightInvalid')}</p>
      )}

      {/* Fever / Infection toggle */}
      <button
        type="button"
        onClick={() => setFeverOrInfection((v) => !v)}
        className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
          feverOrInfection
            ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-xl ${
              feverOrInfection
                ? 'bg-rose-500 text-white'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Thermometer className="w-4 h-4" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold">{t('journal.fever')}</p>
            <p className="text-[11px] opacity-80">
              {journalSettings?.care?.route === 'infusion'
                ? en
                  ? 'Tell the care team before the infusion'
                  : 'À signaler au service avant la perfusion'
                : t('journal.feverHelp')}
            </p>
          </div>
        </div>
        <div
          className={`w-6 h-6 rounded-full flex items-center justify-center border ${
            feverOrInfection
              ? 'bg-rose-500 border-rose-500 text-white'
              : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {feverOrInfection && <Check className="w-4 h-4" />}
        </div>
      </button>

      {/* Bien-être : Moral, Sommeil & Hydratation */}
      <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/50 border border-sky-200/60 dark:border-slate-700/60 space-y-3">
        <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
          {t('journal.wellbeing')}
        </span>

        <div>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            {t('journal.mood')}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood((prev) => (prev === m ? undefined : m))}
                className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                  mood === m
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t(`journal.mood.${m}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              {t('journal.sleep')}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {SLEEP_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSleepQuality((prev) => (prev === s ? undefined : s))}
                  className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    sleepQuality === s
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t(`journal.sleep.${s}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              {t('journal.water')}
            </span>
            <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
              <button
                type="button"
                onClick={() => setWaterGlasses((w) => Math.max(0, w - 1))}
                className="p-1 text-slate-500 hover:text-slate-800"
                aria-label={t('journal.lessWater')}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-300">
                <Droplets className="w-3.5 h-3.5" />
                {waterGlasses}
              </span>
              <button
                type="button"
                onClick={() => setWaterGlasses((w) => w + 1)}
                className="p-1 text-slate-500 hover:text-slate-800"
                aria-label={t('journal.moreWater')}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {modules.digestive && (
        <>
          {/* Aliments suspectés */}
          <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-slate-800/50 border border-amber-200/60 dark:border-slate-700/60 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {t('journal.foods')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allDisplayFoods.map((food) => {
                const active = suspectedFoods.includes(food)
                return (
                  <button
                    key={food}
                    type="button"
                    onClick={() => toggleFood(food)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {displayFood(food)}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customFood}
                onChange={(e) => setCustomFood(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomFood()
                  }
                }}
                placeholder={t('journal.foodPlaceholder')}
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddCustomFood}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500/30"
                aria-label={t('journal.addFood')}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
      {/* Quick tags */}
      <div>
        <div className="flex items-center gap-1.5 mb-2">
          <Flame className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('journal.tags')}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {allDisplayTags.map((tag) => {
            const active = tags.includes(tag)
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {displayTag(tag)}
              </button>
            )
          })}
        </div>
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            value={customTag}
            onChange={(e) => setCustomTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleAddCustomTag()
              }
            }}
            placeholder={t('journal.tagPlaceholder')}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddCustomTag}
            className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700"
            aria-label={t('journal.addTag')}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Free text note */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
          {t('journal.note')}
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('journal.notePlaceholder')}
          className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {modules.crohn && !parent && (
        <>
          {/* Score de Harvey-Bradshaw estimé */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <Gauge className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t('hbi.title')}</p>
                <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {t('journal.hbiHelp')}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xl font-extrabold text-slate-900 dark:text-white">{hbi.score}</p>
            </div>
          </div>
        </>
      )}
      <SaveError message={saveError} />

      <button
        type="submit"
        disabled={!ids || saving || weightInvalid}
        className="w-full py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors flex items-center justify-center gap-2"
      >
        {savedToast ? (
          <>
            <Check className="w-4 h-4" />
            {t('journal.saved')}
          </>
        ) : saving ? (
          t('common.saving')
        ) : (
          t('journal.save')
        )}
      </button>
    </form>
  )
}

interface DailyJournalSheetProps {
  dateKey: string | null
  onClose: () => void
}

export function DailyJournalSheet({ dateKey, onClose }: DailyJournalSheetProps) {
  const { t } = useI18n()
  const appointments=useLiveQuery(async()=>{
    if(!dateKey)return []
    const settings=await db.settings.get('default')
    const items=(settings?.appointments??[]).filter(a=>a.date===dateKey).map(a=>({kind:a.kind,details:[a.time,a.label,a.place].filter(Boolean).join(' · ')}))
    if(settings?.nextDoctorAppointment===dateKey)items.push({kind:'gastro',details:''})
    if(settings?.nextLabDate===dateKey)items.push({kind:'prise_de_sang',details:''})
    return items
  },[dateKey])
  if (!dateKey) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {t('journal.daily')}
            </p>
            <h2 className="text-base font-bold capitalize text-slate-900 dark:text-white">
              {formatDate(dateKey)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {appointments?.map(({kind,details},i)=><div className="mb-3 rounded-xl p-3 text-sm bg-teal-50 dark:bg-teal-950 text-teal-900 dark:text-teal-100" key={i}>
            <strong>{t(`appt.kind.${kind}`)}</strong>{details&&<p>{details}</p>}
          </div>)}
          <DailyJournalForm dateKey={dateKey} onClose={onClose} isModal />
        </div>
      </div>
    </div>
  )
}
