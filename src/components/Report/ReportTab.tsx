import { Overview } from '../Labs/Overview'

import type { Focus } from '../../utils/profile'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Download,
  FileText,
  FlaskConical,
  Gauge,
  Scale,
  Syringe,
} from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DEFAULT_SETTINGS, db, getSiteLabel } from '../../db/database'
import { formatNumber, useI18n } from '../../i18n'
import { displayFood, displayShiftReason, displayTag } from '../../i18n/dataLabels'
import { signalUsefulMoment } from '../../utils/bubbleSchedule'
import { openPaywall, usePremium } from '../../utils/premium'
import { PremiumBadge } from '../Premium/PremiumLock'
import { formatDate, formatShortDate, toDateKey } from '../../utils/dateUtils'

import { buildMedicalReport, exportReportToPdf, formatReportAsText } from '../../utils/reportGenerator'

type PeriodPreset = 'current_month' | 'previous_month' | 'custom'

function getMonthBounds(offsetMonths: number): { start: string; end: string } {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1, 12, 0, 0)
  const last = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0, 12, 0, 0)
  return { start: toDateKey(first), end: toDateKey(last) }
}

export function ReportTab() {
  const { language, t, tn } = useI18n()
  const currentBounds = getMonthBounds(0)
  const [preset, setPreset] = useState<PeriodPreset>('current_month')
  const [customStart, setCustomStart] = useState(currentBounds.start)
  const [customEnd, setCustomEnd] = useState(currentBounds.end)
  const [copied, setCopied] = useState(false)
  const [includeQuestions, setIncludeQuestions] = useState(true)
  const [includeNotes, setIncludeNotes] = useState(false)
  const [includeName, setIncludeName] = useState(false)
  const [focus, setFocus] = useState<Focus>('all')
  const premium = usePremium()

  const settings = useLiveQuery(() => db.settings.get('default'), [])
  const injections = useLiveQuery(() => db.injections.toArray(), [])
  const dailyEntries = useLiveQuery(() => db.dailyEntries.toArray(), [])
  const labResults = useLiveQuery(() => db.labResults.toArray(), [])

  const { startDate, endDate } = useMemo(() => {
    if (preset === 'current_month') {
      const b = getMonthBounds(0)
      return { startDate: b.start, endDate: b.end }
    }
    if (preset === 'previous_month') {
      const b = getMonthBounds(-1)
      return { startDate: b.start, endDate: b.end }
    }
    if (!premium) {
      // Premium arrêté pendant l'affichage d'une période libre : retour au mois en cours
      const b = getMonthBounds(0)
      return { startDate: b.start, endDate: b.end }
    }
    return {
      startDate: customStart <= customEnd ? customStart : customEnd,
      endDate: customStart <= customEnd ? customEnd : customStart,
    }
  }, [preset, customStart, customEnd, premium])

  const report = useMemo(() => {
    void language // textes traduits à la construction : à refaire quand la langue change
    return buildMedicalReport({
      startDate,
      endDate,
      settings: settings ?? DEFAULT_SETTINGS,
      injections: injections ?? [],
      dailyEntries: dailyEntries ?? [],
      labResults: labResults ?? [],
      focus,
      includeQuestions,
      includeName,
      includeNotes,
    })
  }, [
    startDate,
    endDate,
    settings,
    injections,
    dailyEntries,
    labResults,
    includeQuestions,
    includeName,
    includeNotes,
    language,
    focus,
  ])

  const plainText = useMemo(() => formatReportAsText(report), [report])

  async function handleCopy() {
    await navigator.clipboard.writeText(plainText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('report.title')}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('report.period', {
                  start: formatDate(startDate, { day: 'numeric', month: 'short' }),
                  end: formatDate(endDate, { day: 'numeric', month: 'short', year: 'numeric' }),
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-sm shadow-teal-600/20 transition-all"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? t('report.copied') : t('report.copy')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!premium) {
                  openPaywall('reportPdf')
                  return
                }
                void exportReportToPdf(report).then(signalUsefulMoment)
              }}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              {t('report.exportPdf')}
              {!premium && <PremiumBadge />}
            </button>
          </div>
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'current_month' as const, label: t('report.currentMonth') },
            { id: 'previous_month' as const, label: t('report.previousMonth') },
            { id: 'custom' as const, label: t('report.custom') },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => (p.id === 'custom' && !premium ? openPaywall('history') : setPreset(p.id))}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                preset === p.id
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {p.label}
              {p.id === 'custom' && !premium && <PremiumBadge />}
            </button>
          ))}
        </div>

        {preset === 'custom' && premium && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                {t('report.from')}
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">{t('report.to')}</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
          </div>
        )}
        {!!settings?.profiles?.length && (
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
            {language === 'fr' ? 'Signes à présenter en premier' : 'Show these signs first'}
            <select
              className="w-full mt-1 rounded-xl p-2 bg-slate-100 dark:bg-slate-800"
              value={focus}
              onChange={(e) => setFocus(e.target.value as Focus)}
            >
              {['all', 'digestive', 'joint', 'skin'].map((key, i) => (
                <option value={key} key={key}>
                  {
                    (language === 'fr'
                      ? ['Suivi général', 'Gastro-entérologie', 'Rhumatologie', 'Dermatologie']
                      : ['General', 'Gastroenterology', 'Rheumatology', 'Dermatology'])[i]
                  }
                </option>
              ))}
            </select>
          </label>
        )}
        {/* Contenu facultatif du rapport */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { label: t('report.includeQuestions'), checked: includeQuestions, set: setIncludeQuestions },
            ...(settings?.patientName
              ? [
                  {
                    label: language === 'fr' ? 'Inclure mon nom' : 'Include my name',
                    checked: includeName,
                    set: setIncludeName,
                  },
                ]
              : []),
            { label: t('report.includeNotes'), checked: includeNotes, set: setIncludeNotes },
          ].map((opt) => (
            <label
              key={opt.label}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                opt.checked
                  ? 'bg-teal-500/10 border-teal-500/40 text-teal-800 dark:text-teal-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="w-3.5 h-3.5 accent-teal-600"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </section>

      {report.profileLines.length > 0 && (
        <section className="p-4 rounded-2xl bg-teal-50 dark:bg-slate-800 text-sm space-y-1 text-slate-800 dark:text-slate-100">
          <h3 className="font-bold">{language === 'fr' ? 'Mon suivi personnalisé' : 'My tracking'}</h3>
          {report.profileLines.map((v) => (
            <p key={v}>{v}</p>
          ))}
        </section>
      )}
      {/* Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Traitement */}
        <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
          <div className="flex items-center gap-2">
            <Syringe className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t('report.treatment', { treatment: report.treatmentName })}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {report.mixedRoutes
                  ? language === 'fr'
                    ? 'Administrations enregistrées'
                    : 'Recorded administrations'
                  : report.isInfusion
                    ? t('report.done.infusion')
                    : report.isOral
                      ? t('report.done.oral')
                      : t('report.done.injection')}
              </p>
              <p className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-100 mt-0.5">
                {report.doneInjections.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                {t('report.shifts')}
              </p>
              <p className="text-2xl font-extrabold text-amber-900 dark:text-amber-100 mt-0.5">
                {report.shiftedInjections.length}
              </p>
            </div>
          </div>

          {report.doneInjections.length > 0 && (
            <ul className="space-y-1.5 text-[13px]">
              {report.doneInjections.map((inj) => (
                <li
                  key={inj.id}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {formatShortDate(inj.actualDate ?? inj.scheduledDate)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {inj.route === 'infusion'
                      ? language === 'fr'
                        ? 'Perfusion'
                        : 'Infusion'
                      : inj.site
                        ? getSiteLabel(inj.site, Boolean(inj.site2))
                        : inj.doseMg > 0
                          ? `${formatNumber(inj.doseMg)} mg`
                          : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {report.shiftedInjections.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                {t('report.shiftReasons')}
              </p>
              {report.shiftedInjections.map((inj) => (
                <div
                  key={inj.id}
                  className="text-xs px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200"
                >
                  {t('report.plannedOn', { date: formatShortDate(inj.scheduledDate) })}{' '}
                  <strong>
                    {inj.shiftDays && inj.shiftDays < 0
                      ? tn('report.shiftEarlier', -inj.shiftDays)
                      : tn('report.shiftLater', inj.shiftDays ?? 0)}
                  </strong>{' '}
                  ({inj.shiftReason ? displayShiftReason(inj.shiftReason) : t('calendar.shiftedDefault')})
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Symptômes & Pics */}
        {!report.totalLoggedDays ? (
          <p className="p-5 rounded-3xl bg-white dark:bg-slate-900">
            {language === 'fr'
              ? 'Aucune saisie dans le journal sur cette période.'
              : 'No entries for this period.'}
          </p>
        ) : (
          <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {tn('report.symptoms', report.totalLoggedDays)}
                </h3>
              </div>
              {report.feverDays > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
                  {t('report.feverDays', { count: report.feverDays })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {report.digestive && (
                <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">{t('report.digestive')}</p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t('report.days', { count: report.digestiveDays })}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {t('report.avg', { value: formatNumber(report.avgDigestive) })}
                  </p>
                </div>
              )}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-500">{t('report.joint')}</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {t('report.days', { count: report.jointDays })}
                </p>
                <p className="text-[10px] text-slate-400">
                  {t('report.avg', { value: formatNumber(report.avgJoint) })}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-500">{t('report.fatigue')}</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {t('report.days', { count: report.fatigueDays })}
                </p>
                <p className="text-[10px] text-slate-400">
                  {t('report.avg', { value: formatNumber(report.avgFatigue) })}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-500">{t('report.migraines')}</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {t('report.days', { count: report.migraineDays })}
                </p>
                <p className="text-[10px] text-slate-400">
                  {t('report.avg', { value: formatNumber(report.avgMigraine) })}
                </p>
              </div>
            </div>

            {(report.virusDays > 0 || report.antibioticDays > 0) && (
              <div className="flex flex-wrap gap-2 text-xs">
                {report.virusDays > 0 && (
                  <span className="px-2.5 py-1 rounded-full font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300">
                    🦠 {t('report.virusDays', { count: report.virusDays })}
                  </span>
                )}
                {report.antibioticDays > 0 && (
                  <span className="px-2.5 py-1 rounded-full font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                    💊 {t('report.antibioticDays', { count: report.antibioticDays })}
                  </span>
                )}
              </div>
            )}

            {report.hasTransit && (
              <div className="grid grid-cols-4 gap-2 text-center p-2.5 rounded-2xl bg-amber-50/60 dark:bg-slate-800/50 border border-amber-100 dark:border-slate-700/60">
                <div>
                  <p className="text-[10px] text-slate-500">{t('report.stoolsPerDay')}</p>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatNumber(report.avgStoolCount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">{t('report.liquid')}</p>
                  <p className="text-sm font-extrabold text-amber-700 dark:text-amber-300">
                    {t('report.days', { count: report.liquidStoolDays })}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">{t('report.nocturnal')}</p>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
                    {t('report.days', { count: report.nocturnalStoolDays })}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">{t('report.blood')}</p>
                  <p
                    className={`text-sm font-extrabold ${
                      report.bloodStoolDays > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {t('report.days', { count: report.bloodStoolDays })}
                  </p>
                </div>
              </div>
            )}

            {report.peakDays.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t('report.peaks', { count: report.peakDays.length })}
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {report.peakDays.map((p) => (
                    <div
                      key={p.date}
                      className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 text-slate-800 dark:text-slate-200"
                    >
                      <div>
                        <span className="font-bold">{formatShortDate(p.date)}</span>
                        <span className="text-slate-500 dark:text-slate-400"> · {p.details.join(', ')}</span>
                      </div>
                      {p.isEndOfCycle && (
                        <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                          {t('report.endOfCycle')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {report.topSuspectedFoods.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {t('report.suspectedFoods')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {report.topSuspectedFoods.map((f) => (
                    <span
                      key={f.food}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    >
                      {displayFood(f.food)} ({f.count}x)
                    </span>
                  ))}
                </div>
              </div>
            )}

            {report.topTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {report.topTags.map((x) => (
                  <span
                    key={x.tag}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    {displayTag(x.tag)} ({x.count})
                  </span>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Score de Harvey-Bradshaw & Poids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {report.hbi && (
          <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('hbi.title')}</h3>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-500">{t('report.average')}</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {formatNumber(report.hbi.average)}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-500">{t('report.maximum')}</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{report.hbi.max}</p>
              </div>
            </div>
            {report.hbi.points.length >= 2 && (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={report.hbi.points.map((p) => ({ ...p, label: formatShortDate(p.date) }))}
                    margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={16}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine y={5} stroke="#f59e0b" strokeDasharray="4 4" />
                    <Tooltip
                      contentStyle={{ borderRadius: '14px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(value) => [String(value), t('report.score')]}
                    />
                    <Line type="monotone" dataKey="score" stroke="#0d9488" strokeWidth={2} dot={{ r: 2.5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="text-[10px] leading-relaxed text-slate-400">{t('journal.hbiHelp')}</p>
          </section>
        )}

        <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('report.weight')}</h3>
            </div>
            {report.weight?.significantLoss && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
                <AlertTriangle className="w-3 h-3" />
                {t('report.weightLoss')}
              </span>
            )}
          </div>

          {!report.weight ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('report.weightEmpty')}</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">{t('report.weightStart')}</p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {formatNumber(report.weight.firstKg)}
                  </p>
                  <p className="text-[10px] text-slate-400">kg</p>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">{t('report.weightLast')}</p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {formatNumber(report.weight.lastKg)}
                  </p>
                  <p className="text-[10px] text-slate-400">kg</p>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">{t('report.weightChange')}</p>
                  <p
                    className={`text-lg font-extrabold ${
                      report.weight.significantLoss
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {report.weight.changeKg > 0 ? '+' : ''}
                    {formatNumber(report.weight.changeKg)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {t('report.weightPercent', {
                      percent: `${report.weight.changePercent > 0 ? '+' : ''}${formatNumber(report.weight.changePercent)}`,
                    })}
                  </p>
                </div>
              </div>
              {report.weight.points.length >= 2 && (
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={report.weight.points.map((p) => ({ ...p, label: formatShortDate(p.date) }))}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={16}
                      />
                      <YAxis
                        domain={['dataMin - 2', 'dataMax + 2']}
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{ borderRadius: '14px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                        formatter={(value) => [`${formatNumber(Number(value))} kg`, t('report.weight')]}
                      />
                      <Line
                        type="monotone"
                        dataKey="weightKg"
                        stroke="#0d9488"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
              {report.weight.significantLoss && (
                <p className="text-[11px] text-rose-700 dark:text-rose-300">{t('report.weightWarning')}</p>
              )}
            </>
          )}
        </section>
      </div>

      {report.cycleLines.length > 0 && (
        <section className="p-4 rounded-2xl bg-teal-50 dark:bg-slate-800 text-sm space-y-2 text-slate-800 dark:text-slate-100">
          <h3 className="font-bold">
            {language === 'fr' ? 'Entre deux prises · moyennes' : 'Between doses · averages'}
          </h3>
          {report.cycleLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}
      {/* Effet fin de dose chart */}
      <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {report.isInfusion
                ? t('report.endOfDose.infusion')
                : report.isOral
                  ? t('report.endOfDose.oral')
                  : t('report.endOfDose.injection')}
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">{t('report.meanScore')}</span>
        </div>

        {report.endOfDoseCurve.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tn('report.endOfDoseNA', report.cycleDays)}
          </p>
        ) : report.endOfDoseCurve.some((b) => b.daysCount > 0) ? (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.endOfDoseCurve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 5]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '14px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(value) => [`${formatNumber(Number(value))} / 5`, t('report.meanSymptoms')]}
                />
                <Bar dataKey="avgScore" fill="#0d9488" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {report.isInfusion
              ? t('report.endOfDoseEmpty.infusion')
              : report.isOral
                ? t('report.endOfDoseEmpty.oral')
                : t('report.endOfDoseEmpty.injection')}
          </p>
        )}
      </section>

      {report.readings.length ? (
        <Overview data={report.readings} start={report.startDate} />
      ) : (
        <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('report.latestLabs')}</h3>
          </div>

          <p>{t('reportText.noLabs')}</p>
        </section>
      )}
      {/* Email preview */}
      <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('report.preview')}
        </h3>
        <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/60">
          {plainText}
        </pre>
      </section>
    </div>
  )
}
