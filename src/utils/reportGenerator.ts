import { series, type Reading, label, stateText, decimal } from './observations'
import { renderReport } from './renderReport'
import { areas, modulesFor, symptomLines, type Focus } from './profile'
import { COPYRIGHT } from '../config/support'
import { getSiteLabel } from '../db/database'
import { getLanguage, formatNumber, t, tn } from '../i18n'
import {
  displayFood,
  displayShiftReason,
  displayTag,
  displayTreatment,
  displayVaccine,
  storedFood,
  storedTag,
} from '../i18n/dataLabels'
import type { AppSettings, DailyEntry, InjectionRecord, LabResult } from '../types'
import { computeHbi } from './hbi'
import { VACCINE_PRESETS, getVaccineStatus } from './vaccines'
import { diffDays, formatDate, formatShortDate } from './dateUtils'

import { routeOf } from './care'
import { isNativeApp, saveBlob } from './native'

export interface PeakDayInfo {
  date: string
  maxScore: number
  details: string[]
  isEndOfCycle: boolean
}

export interface EndOfDoseBucket {
  label: string
  avgScore: number
  daysCount: number
}

export interface WeightSummary {
  points: { date: string; weightKg: number }[]
  firstKg: number
  lastKg: number
  changeKg: number
  changePercent: number
  /** Perte d'au moins 5 % sur la période : signal à signaler au médecin */
  significantLoss: boolean
}

export interface HbiSummary {
  points: { date: string; score: number }[]
  average: number
  max: number
  remissionDays: number
  activeDays: number
}

export interface VaccineReportLine {
  name: string
  lastDate?: string
  status: string
  toDo: boolean
}

export interface MedicalReportSummary {
  painMap: { name: string; x: number; y: number; score: number }[]
  readings: Reading[][]
  patientName?: string
  profileLines: string[]
  ibdTitle: boolean
  cycleLines: string[]
  digestive: boolean
  hasTransit: boolean
  startDate: string
  endDate: string
  treatmentName: string
  mixedRoutes: boolean
  isInfusion: boolean
  isOral: boolean
  cycleDays: number
  doneInjections: InjectionRecord[]
  shiftedInjections: InjectionRecord[]
  totalLoggedDays: number
  digestiveDays: number
  jointDays: number
  fatigueDays: number
  migraineDays: number
  feverDays: number
  virusDays: number
  antibioticDays: number
  avgDigestive: number
  avgJoint: number
  avgFatigue: number
  avgMigraine: number
  avgStoolCount: number
  liquidStoolDays: number
  nocturnalStoolDays: number
  bloodStoolDays: number
  endOfDoseCurve: EndOfDoseBucket[]
  peakDays: PeakDayInfo[]
  /** Libellés tels qu'enregistrés (à afficher avec displayFood / displayTag) */
  topSuspectedFoods: { food: string; count: number }[]
  topTags: { tag: string; count: number }[]

  weight?: WeightSummary
  hbi?: HbiSummary
  vaccines: VaccineReportLine[]
  /** Questions encore à poser (vide si l'option est désactivée) */
  openQuestions: string[]
  /** Notes libres du journal sur la période (vide si l'option est désactivée) */
  journalNotes: { date: string; text: string }[]
}

export function buildWeightSummary(entries: DailyEntry[]): WeightSummary | undefined {
  const points = entries
    .filter((e) => typeof e.weightKg === 'number' && Number.isFinite(e.weightKg))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, weightKg: e.weightKg! }))
  if (points.length === 0) return undefined
  const firstKg = points[0].weightKg
  const lastKg = points[points.length - 1].weightKg
  const changeKg = round1(lastKg - firstKg)
  const changePercent = round1((changeKg / firstKg) * 100)
  return {
    points,
    firstKg,
    lastKg,
    changeKg,
    changePercent,
    significantLoss: points.length >= 2 && changePercent <= -5,
  }
}

export function buildHbiSummary(entries: DailyEntry[]): HbiSummary | undefined {
  if (entries.length === 0) return undefined
  const points = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, score: computeHbi(e).score }))
  const scores = points.map((p) => p.score)
  const remissionDays = scores.filter((s) => s < 5).length
  return {
    points,
    average: round1(scores.reduce((a, b) => a + b, 0) / scores.length),
    max: Math.max(...scores),
    remissionDays,
    activeDays: scores.length - remissionDays,
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function dayLabel(n: number): string {
  return n === 0 ? t('report.bucket.day0') : t('report.bucket.day', { n })
}

function rangeLabel(from: number, to: number): string {
  return t('report.bucket.range', { from: dayLabel(from), to: dayLabel(to) })
}

/**
 * Découpe le cycle en 4 tranches de « jours restants avant la prochaine prise ».
 * Ex. cycle 14 j : J-13 et avant / J-10 à J-7 / J-6 à J-4 / J-3 à Jour J.
 * Pour un cycle de moins de 4 jours (traitement quotidien), la courbe n'a pas de sens.
 */
export function buildEndOfDoseBuckets(cycleDays: number): { label: string; min: number; max: number }[] {
  if (!Number.isFinite(cycleDays) || cycleDays < 4) return []
  const e1 = Math.round(cycleDays * 0.25)
  const e2 = Math.round(cycleDays * 0.5)
  const e3 = Math.round(cycleDays * 0.75)
  return [
    {
      label: t('report.bucket.before', { from: dayLabel(e3) }),
      min: e3,
      max: Number.POSITIVE_INFINITY,
    },
    { label: rangeLabel(e3 - 1, e2), min: e2, max: e3 - 1 },
    { label: rangeLabel(e2 - 1, e1), min: e1, max: e2 - 1 },
    { label: rangeLabel(e1 - 1, 0), min: 0, max: e1 - 1 },
  ]
}

// Reconnaît aussi les tags personnels saisis en anglais (« Cold », « End of dose »…)
const VIRUS_TAG = /virus|rhume|\bcold\b/i
const ANTIBIOTIC_TAG = /antibio/i
const END_OF_DOSE_TAG = /fin de dose|end of dose/i

export function buildMedicalReport(params: {
  startDate: string
  endDate: string
  settings: AppSettings
  injections: InjectionRecord[]
  dailyEntries: DailyEntry[]
  labResults: LabResult[]
  /** Inclure les questions pour le médecin (oui par défaut) */
  focus?: Focus
  includeQuestions?: boolean
  /** Inclure les notes libres du journal (non par défaut : elles peuvent être personnelles) */
  includeNotes?: boolean
  includeName?: boolean
}): MedicalReportSummary {
  const { startDate, endDate, settings, injections, dailyEntries, labResults } = params
  const { includeQuestions = true, includeNotes = false } = params

  const doneInjections = injections
    .filter((inj) => {
      if (inj.status !== 'done') return false
      const d = inj.actualDate ?? inj.scheduledDate
      return d >= startDate && d <= endDate
    })
    .sort((a, b) => (a.actualDate ?? a.scheduledDate).localeCompare(b.actualDate ?? b.scheduledDate))

  const shiftedInjections = injections
    .filter(
      (inj) => inj.status === 'shifted' && inj.scheduledDate >= startDate && inj.scheduledDate <= endDate,
    )
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))

  const periodEntries = dailyEntries
    .filter((e) => e.date >= startDate && e.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date))

  const ids = settings.profiles ?? []
  const modules = modulesFor(ids)
  const gutDays = periodEntries.filter((e) => e.digestiveLogged !== false)
  const totalLoggedDays = periodEntries.length
  const digestiveDays = periodEntries.filter((e) => e.digestivePain > 0).length
  const jointDays = periodEntries.filter((e) => e.jointPain > 0).length
  const fatigueDays = periodEntries.filter((e) => e.fatigue > 0).length
  const migraineDays = periodEntries.filter((e) => (e.migraine ?? 0) > 0).length
  const feverDays = periodEntries.filter((e) => e.feverOrInfection).length
  const virusDays = periodEntries.filter((e) => e.tags.some((tag) => VIRUS_TAG.test(tag))).length
  const antibioticDays = periodEntries.filter((e) => e.tags.some((tag) => ANTIBIOTIC_TAG.test(tag))).length

  const avgDigestive =
    gutDays.length > 0 ? round1(gutDays.reduce((s, e) => s + e.digestivePain, 0) / gutDays.length) : 0
  const avgJoint =
    totalLoggedDays > 0 ? round1(periodEntries.reduce((s, e) => s + e.jointPain, 0) / totalLoggedDays) : 0
  const avgFatigue =
    totalLoggedDays > 0 ? round1(periodEntries.reduce((s, e) => s + e.fatigue, 0) / totalLoggedDays) : 0
  const avgMigraine =
    totalLoggedDays > 0
      ? round1(periodEntries.reduce((s, e) => s + (e.migraine ?? 0), 0) / totalLoggedDays)
      : 0

  const entriesWithStools = periodEntries.filter((e) => e.stoolCount !== undefined)
  const avgStoolCount =
    entriesWithStools.length > 0
      ? round1(entriesWithStools.reduce((s, e) => s + (e.stoolCount ?? 0), 0) / entriesWithStools.length)
      : 0
  const liquidStoolDays = periodEntries.filter((e) => e.stoolConsistency === 'liquide').length
  const nocturnalStoolDays = periodEntries.filter((e) => e.nocturnalStools).length
  const bloodStoolDays = periodEntries.filter((e) => e.bloodInStools).length

  // Identify symptom peaks (score >= 3, fever, or 'Fin de dose' tag) and check proximity to next injection
  const allInjectionDates = injections
    .filter((i) => i.status === 'done' || i.status === 'planned')
    .map((i) => i.actualDate ?? i.scheduledDate)
    .sort()

  const buckets = buildEndOfDoseBuckets(settings.cycleDays).map((b) => ({
    ...b,
    scores: [] as number[],
  }))
  // Fenêtre « fin de cycle » proportionnelle au cycle (3 jours pour un cycle de 14 j)
  const endOfCycleWindow = Math.max(1, Math.min(3, Math.round(settings.cycleDays / 4)))

  for (const e of periodEntries) {
    const nextInj = allInjectionDates.find((d) => d >= e.date)
    if (!nextInj || buckets.length === 0) continue
    const daysLeft = diffDays(e.date, nextInj)
    if (modules.digestive && e.digestiveLogged === false) continue
    const meanSymptom = modules.digestive
      ? (e.digestivePain + e.jointPain + e.fatigue) / 3
      : (e.jointPain + e.fatigue) / 2
    const bucket = buckets.find((b) => daysLeft >= b.min && daysLeft <= b.max)
    if (bucket) bucket.scores.push(meanSymptom)
  }

  const endOfDoseCurve: EndOfDoseBucket[] = buckets.map((b) => ({
    label: b.label,
    daysCount: b.scores.length,
    avgScore: b.scores.length > 0 ? round1(b.scores.reduce((s, v) => s + v, 0) / b.scores.length) : 0,
  }))

  // Only compare full intervals between recorded administrations within the report.
  const cycleLines: string[] = []
  const en = getLanguage() === 'en'
  for (let i = 1; i < doneInjections.length; i++) {
    if (
      doneInjections[i - 1].medicine !== doneInjections[i].medicine ||
      doneInjections[i - 1].route !== doneInjections[i].route
    )
      continue
    const from = doneInjections[i - 1].actualDate ?? doneInjections[i - 1].scheduledDate
    const to = doneInjections[i].actualDate ?? doneInjections[i].scheduledDate
    const span = diffDays(from, to)
    if (span < 2) continue
    const days = periodEntries.filter((e) => e.date >= from && e.date < to)
    if (!days.length) continue
    const mean = (values: number[]) =>
      values.length ? formatNumber(round1(values.reduce((sum, n) => sum + n, 0) / values.length)) + '/5' : '—'
    const gut = days.filter((e) => e.digestiveLogged !== false).map((e) => e.digestivePain)
    cycleLines.push(
      [
        formatShortDate(from) + ' → ' + formatShortDate(to),
        days.length + '/' + span + (en ? ' days logged' : ' j saisis'),
        (en ? 'Joints ' : 'Articulations ') + mean(days.map((e) => e.jointPain)),
        'Fatigue ' + mean(days.map((e) => e.fatigue)),
        ...(modules.digestive ? [(en ? 'Digestive ' : 'Digestif ') + mean(gut)] : []),
      ].join(' · '),
    )
  }
  const peakDays: PeakDayInfo[] = []
  for (const e of periodEntries) {
    const mig = e.migraine ?? 0
    // Suivi digestif masqué dans le profil : il ne compte pas dans les pics
    const gut = modules.digestive ? e.digestivePain : 0
    const maxScore = Math.max(gut, e.jointPain, e.fatigue, mig)
    const hasEndOfDoseTag = e.tags.some((tag) => END_OF_DOSE_TAG.test(tag))
    if (maxScore >= 3 || e.feverOrInfection || hasEndOfDoseTag) {
      const details: string[] = []
      if (gut >= 3) {
        details.push(t('report.peak.digestive', { score: gut }))
      }
      if (e.jointPain >= 3) {
        details.push(t('report.peak.joint', { score: e.jointPain }))
      }
      if (e.fatigue >= 3) {
        details.push(t('report.peak.fatigue', { score: e.fatigue }))
      }
      if (mig >= 3) details.push(t('report.peak.migraine', { score: mig }))
      if (e.feverOrInfection) details.push(t('report.peak.fever'))
      if (hasEndOfDoseTag) details.push(t('report.peak.endOfDose'))

      const isEndOfCycle =
        hasEndOfDoseTag ||
        allInjectionDates.some((injDate) => {
          const delta = diffDays(e.date, injDate)
          return delta >= 1 && delta <= endOfCycleWindow
        })

      peakDays.push({
        date: e.date,
        maxScore,
        details,
        isEndOfCycle,
      })
    }
  }

  // Count tags & suspected foods
  const tagMap = new Map<string, number>()
  const foodMap = new Map<string, number>()
  for (const e of periodEntries) {
    // Ensemble : un même libellé saisi en deux langues ne compte qu'une fois par jour
    for (const tag of new Set(e.tags.map(storedTag))) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1)
    }
    for (const food of new Set((e.suspectedFoods ?? []).map(storedFood))) {
      foodMap.set(food, (foodMap.get(food) ?? 0) + 1)
    }
  }
  const topTags = Array.from(tagMap.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  const topSuspectedFoods = Array.from(foodMap.entries())
    .map(([food, count]) => ({ food, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  // Lab comparisons (use labs up to endDate, or latest overall if none in range)
  const sortedLabs = [...labResults].sort((a, b) => a.date.localeCompare(b.date))
  const labsInOrBeforePeriod = sortedLabs.filter((l) => l.date <= endDate)
  const referenceLabs = labsInOrBeforePeriod

  const vaccineRecords = settings.vaccinations ?? []
  const vaccines: VaccineReportLine[] = VACCINE_PRESETS.map((preset) => {
    const status = getVaccineStatus(preset, vaccineRecords, endDate)
    return {
      name: displayVaccine(preset.name),
      lastDate: status.lastDate,
      status: status.text,
      toDo: status.tone === 'todo',
    }
  })
  const presetNames = new Set(VACCINE_PRESETS.map((p) => p.name))
  const otherVaccines = new Map<string, string>()
  for (const r of vaccineRecords) {
    if (presetNames.has(r.vaccine) || r.date > endDate) continue
    const prev = otherVaccines.get(r.vaccine)
    if (!prev || r.date > prev) otherVaccines.set(r.vaccine, r.date)
  }
  for (const [name, lastDate] of otherVaccines) {
    vaccines.push({ name, lastDate, status: t('vaccine.status.done'), toDo: false })
  }

  return {
    startDate,
    endDate,
    treatmentName: displayTreatment(settings.treatmentName),
    mixedRoutes: doneInjections.some(
      (i) =>
        (i.route && i.route !== routeOf(settings)) ||
        (i.medicine && i.medicine !== settings.treatmentName) ||
        (!i.route && routeOf(settings) === 'infusion'),
    ),
    isInfusion: routeOf(settings) === 'infusion',
    isOral: routeOf(settings) === 'oral',
    cycleDays: settings.cycleDays,
    doneInjections,
    shiftedInjections,
    totalLoggedDays,
    digestiveDays,
    jointDays,
    fatigueDays,
    migraineDays,
    feverDays,
    virusDays,
    antibioticDays,
    avgDigestive,
    avgJoint,
    avgFatigue,
    avgMigraine,
    avgStoolCount,
    liquidStoolDays,
    nocturnalStoolDays,
    bloodStoolDays,
    endOfDoseCurve,
    peakDays,
    topSuspectedFoods,
    topTags,

    painMap: areas
      .map(([key, fr, eng, x, y]) => ({
        name: en ? eng : fr,
        x,
        y,
        score: periodEntries.reduce((n, e) => Math.max(n, e.details?.pain?.[key] ?? 0), 0),
      }))
      .filter((a) => a.score > 0),
    readings: series(referenceLabs),
    patientName: params.includeName ? settings.patientName : undefined,
    weight: buildWeightSummary(periodEntries),
    profileLines: symptomLines(periodEntries, ids, params.focus),
    ibdTitle: ids.length === 0 || ids.some((i) => ['crohn', 'rch', 'ibd'].includes(i)),
    cycleLines,
    digestive: modules.digestive,
    hasTransit: modules.digestive && entriesWithStools.length > 0,
    hbi:
      modules.crohn && settings.care?.role !== 'parent'
        ? buildHbiSummary(periodEntries.filter((e) => e.crohnLogged !== false))
        : undefined,
    vaccines,
    openQuestions: includeQuestions
      ? (settings.doctorQuestions ?? [])
          .filter((q) => !q.askedAt)
          .map((q) => q.text.trim())
          .filter(Boolean)
      : [],
    journalNotes: includeNotes
      ? periodEntries
          .filter((e) => (e.notes ?? '').trim())
          .map((e) => ({ date: e.date, text: e.notes.trim() }))
      : [],
  }
}

export function formatReportAsText(report: MedicalReportSummary): string {
  const lines: string[] = []
  const kind = report.isInfusion ? 'infusion' : report.isOral ? 'oral' : 'injection'
  const longDate = (key: string) => formatDate(key, { day: 'numeric', month: 'long', year: 'numeric' })
  const signed = (n: number) => `${n > 0 ? '+' : ''}${formatNumber(n)}`

  lines.push(
    report.ibdTitle
      ? t('reportText.title', { treatment: report.treatmentName })
      : (getLanguage() === 'en' ? 'Follow-up report' : 'Bilan de suivi') + ' — ' + report.treatmentName,
  )
  lines.push(t('reportText.period', { start: longDate(report.startDate), end: longDate(report.endDate) }))
  if (report.patientName) lines.push(report.patientName)
  lines.push('')

  if (report.openQuestions.length > 0) {
    lines.push(t('reportText.questions'))
    for (const q of report.openQuestions) lines.push(`- ${q}`)
    lines.push('')
  }

  lines.push(t('reportText.treatment', { treatment: report.treatmentName }))
  if (report.mixedRoutes)
    lines.push(
      (getLanguage() === 'en' ? 'Recorded administrations: ' : 'Administrations enregistrées : ') +
        report.doneInjections.length,
    )
  else lines.push(tn(`reportText.done.${kind}`, report.cycleDays, { done: report.doneInjections.length }))
  for (const inj of report.doneInjections) {
    const d = formatShortDate(inj.actualDate ?? inj.scheduledDate)
    const details = [
      inj.route === 'infusion' ? (getLanguage() === 'en' ? 'Infusion' : 'Perfusion') : undefined,
      inj.medicine,
      inj.site ? getSiteLabel(inj.site, Boolean(inj.site2)) : undefined,
      inj.doseMg > 0 ? `${formatNumber(inj.doseMg)} mg` : undefined,
    ].filter(Boolean)
    lines.push(`  • ${d}${details.length ? ` — ${details.join(', ')}` : ''}`)
  }
  if (report.shiftedInjections.length > 0) {
    lines.push(t('reportText.shifts', { count: report.shiftedInjections.length }))
    for (const inj of report.shiftedInjections) {
      const shift = tn('reportText.shift', Math.abs(inj.shiftDays ?? 0), {
        date: formatShortDate(inj.scheduledDate),
        days: signed(inj.shiftDays ?? 0),
        reason: inj.shiftReason ? displayShiftReason(inj.shiftReason) : t('reportText.noReason'),
      })
      lines.push(`  • ${shift}`)
    }
  } else {
    lines.push(t('reportText.noShift'))
  }
  lines.push('')

  if (report.cycleLines.length)
    lines.push(
      getLanguage() === 'en' ? 'Between doses · averages' : 'Entre deux prises · moyennes',
      ...report.cycleLines,
      '',
    )
  if (report.profileLines.length) lines.push(...report.profileLines, '')
  lines.push(tn('reportText.symptoms', report.totalLoggedDays))
  if (!report.totalLoggedDays)
    lines.push(
      getLanguage() === 'en'
        ? 'No entries for this period.'
        : 'Aucune saisie dans le journal sur cette période.',
    )
  else {
    if (report.digestive)
      lines.push(
        t('reportText.digestive', { days: report.digestiveDays, avg: formatNumber(report.avgDigestive) }),
      )
    lines.push(
      t('reportText.joint', { days: report.jointDays, avg: formatNumber(report.avgJoint) }),
      t('reportText.fatigue', { days: report.fatigueDays, avg: formatNumber(report.avgFatigue) }),
      t('reportText.migraine', { days: report.migraineDays, avg: formatNumber(report.avgMigraine) }),
    )
    if (report.virusDays > 0 || report.antibioticDays > 0) {
      lines.push(t('reportText.infections', { virus: report.virusDays, antibiotics: report.antibioticDays }))
    }
    if (report.hasTransit) {
      lines.push(
        t('reportText.stools', {
          avg: formatNumber(report.avgStoolCount),
          liquid: report.liquidStoolDays,
          nocturnal: report.nocturnalStoolDays,
          blood: report.bloodStoolDays,
        }),
      )
    }
    if (report.feverDays > 0) {
      lines.push(t('reportText.fever', { days: report.feverDays }))
    }
    if (report.peakDays.length > 0) {
      lines.push(t('reportText.peaks', { count: report.peakDays.length }))
      for (const p of report.peakDays) {
        const peak = t('reportText.note', {
          date: formatShortDate(p.date),
          text: p.details.join(', '),
        }).replace(/^- /, '')
        lines.push(`  • ${peak}${p.isEndOfCycle ? ` ${t(`reportText.endOfCycle.${kind}`)}` : ''}`)
      }
    }
    if (report.topSuspectedFoods.length > 0) {
      lines.push(
        t('reportText.foods', {
          list: report.topSuspectedFoods.map((f) => `${displayFood(f.food)} (${f.count}x)`).join(', '),
        }),
      )
    }
    if (report.topTags.length > 0) {
      lines.push(
        t('reportText.tags', {
          list: report.topTags.map((x) => `${displayTag(x.tag)} (${x.count}x)`).join(', '),
        }),
      )
    }
    if (report.hbi)
      lines.push(
        t('hbi.title') +
          ' · ' +
          (getLanguage() === 'en' ? 'estimated mean ' : 'moyenne estimée ') +
          formatNumber(report.hbi.average) +
          ' · max ' +
          report.hbi.max,
        t('journal.hbiHelp'),
      )
    if (report.weight) {
      const w = report.weight
      if (w.points.length >= 2) {
        const change = t('reportText.weightChange', {
          first: formatNumber(w.firstKg),
          firstDate: formatShortDate(w.points[0].date),
          last: formatNumber(w.lastKg),
          lastDate: formatShortDate(w.points[w.points.length - 1].date),
          change: signed(w.changeKg),
          percent: signed(w.changePercent),
        })
        lines.push(w.significantLoss ? `${change} ${t('reportText.weightLoss')}` : change)
      } else {
        lines.push(
          t('reportText.weight', {
            last: formatNumber(w.lastKg),
            date: formatShortDate(w.points[0].date),
          }),
        )
      }
    }
  }
  lines.push('')

  lines.push(t('reportText.labs'))
  if (!report.readings.length) lines.push(t('reportText.noLabs'))
  for (const a of report.readings) {
    const m = a.at(-1)!,
      prev = a.at(-2),
      en = getLanguage() === 'en'
    lines.push(
      '- ' +
        label(m) +
        ' (' +
        longDate(m.date) +
        (m.date < report.startDate ? (en ? ' • before period' : ' • avant période') : '') +
        ') ' +
        decimal(m.value) +
        ' ' +
        m.unit +
        (m.ref ? ' · ' + decimal(m.ref) : '') +
        ' [' +
        stateText(m) +
        ']' +
        (prev
          ? ' · ' + (en ? 'Previous ' : 'Précédent ') + decimal(prev.value) + ' (' + longDate(prev.date) + ')'
          : ''),
    )
  }
  // La section n'apparaît que si le carnet de vaccination est utilisé
  if (report.vaccines.some((v) => v.lastDate)) {
    lines.push('')
    lines.push(t('reportText.vaccines'))
    for (const v of report.vaccines) {
      const last = v.lastDate
        ? t('reportText.vaccineLast', { date: formatShortDate(v.lastDate) })
        : t('reportText.vaccineNone')
      lines.push(t('reportText.vaccine', { vaccine: v.name, last, status: v.status }))
    }
  }

  if (report.journalNotes.length > 0) {
    lines.push('')
    lines.push(t('reportText.notes'))
    for (const n of report.journalNotes) {
      lines.push(
        t('reportText.note', {
          date: formatShortDate(n.date),
          text: n.text.replace(/\s*\n\s*/g, ' / '),
        }),
      )
    }
  }

  return lines.join('\n')
}

/**
 * La police Helvetica intégrée à jsPDF ne couvre que l'encodage WinAnsi :
 * on remplace les caractères hors de ce jeu pour éviter un affichage illisible.
 */
export function toPdfSafeText(text: string): string {
  return text
    .replace(/[→⇒➜]/g, '->')
    .replace(/[←]/g, '<-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[   ]/g, ' ')
    .replace(/[^\n -~\xA0-\xFF‘’“”–—…•€Œœ]/g, '?')
}

export async function exportReportToPdf(report: MedicalReportSummary): Promise<void> {
  // jsPDF (et ses dépendances) n'est chargé qu'au moment de l'export
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const logo = await fetch('./logo-round.png')
    .then(async (response) => (response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined))
    .catch(() => undefined)
  renderReport(doc, report, formatReportAsText(report), toPdfSafeText, logo)
  const pageCount = doc.getNumberOfPages()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    doc.text(page + ' / ' + pageCount, 194, 291, { align: 'right' })
    doc.text(`${t('app.name')} · ${COPYRIGHT}`, 105, 291, { align: 'center' })
  }

  const fileName = t('reportText.pdfFileName', { start: report.startDate, end: report.endDate })
  if (isNativeApp()) {
    // Android : enregistré dans Téléchargements puis ouvert
    await saveBlob(doc.output('blob'), fileName, true)
    return
  }
  doc.save(fileName)
}
