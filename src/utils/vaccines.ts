import { getLanguage, t, type TranslationKey } from '../i18n'
import type { VaccinationRecord } from '../types'
import { addDays, diffDays, formatDate } from './dateUtils'

/**
 * Vaccins habituellement recommandés aux personnes atteintes de MICI, en particulier
 * sous immunosuppresseurs ou biothérapie. Informations générales : le calendrier
 * exact se décide toujours avec le médecin.
 */
export type VaccineRule =
  | { kind: 'seasonal' } // chaque automne
  | { kind: 'once' } // une seule dose (ou schéma décidé par le médecin)
  | { kind: 'doses'; count: number; intervalDays: number } // schéma en plusieurs doses
  | { kind: 'every'; years: number } // rappel régulier

export interface VaccinePreset {
  id: 'grippe' | 'covid' | 'pneumocoque' | 'zona' | 'dtp' | 'hepatite_b'
  /** Nom enregistré dans le carnet : ne pas le renommer (affichage : displayVaccine) */
  name: string
  rule: VaccineRule
}

export const VACCINE_PRESETS: VaccinePreset[] = [
  {
    id: 'grippe',
    name: 'Grippe',
    rule: { kind: 'seasonal' },
  },
  {
    id: 'covid',
    name: 'Covid-19',
    rule: { kind: 'seasonal' },
  },
  {
    id: 'pneumocoque',
    name: 'Pneumocoque',
    rule: { kind: 'once' },
  },
  {
    id: 'zona',
    name: 'Zona (Shingrix)',
    rule: { kind: 'doses', count: 2, intervalDays: 60 },
  },
  {
    id: 'dtp',
    name: 'Diphtérie-Tétanos-Polio',
    rule: { kind: 'every', years: 10 },
  },
  {
    id: 'hepatite_b',
    name: 'Hépatite B',
    rule: { kind: 'once' },
  },
]

/** Vaccins vivants atténués : contre-indiqués sous immunosuppresseurs ou biothérapie. */
export const LIVE_VACCINES: TranslationKey[] = [
  'vaccine.live.yellowFever',
  'vaccine.live.mmr',
  'vaccine.live.varicella',
  'vaccine.live.bcg',
  'vaccine.live.typhoid',
  'vaccine.live.rotavirus',
]

export type VaccineStatusTone = 'ok' | 'todo' | 'info'

export interface VaccineStatus {
  tone: VaccineStatusTone
  text: string
  lastDate?: string
}

/** Début de la saison de vaccination (1er septembre) qui contient la date donnée. */
export function getSeasonStart(todayKey: string): string {
  const year = Number(todayKey.slice(0, 4))
  const month = Number(todayKey.slice(5, 7))
  return `${month >= 9 ? year : year - 1}-09-01`
}

function addYears(key: string, years: number): string {
  return `${Number(key.slice(0, 4)) + years}${key.slice(4)}`
}

/** JJ/MM/AAAA en français ; mois en lettres en anglais, où l'ordre jour / mois est ambigu. */
function formatDueDate(key: string): string {
  return formatDate(key, {
    day: '2-digit',
    month: getLanguage() === 'fr' ? '2-digit' : 'short',
    year: 'numeric',
  })
}

export function getVaccineStatus(
  preset: VaccinePreset,
  records: VaccinationRecord[],
  todayKey: string,
): VaccineStatus {
  const doses = records
    .filter((r) => r.vaccine === preset.name && r.date <= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date))
  const last = doses[doses.length - 1]?.date
  const rule = preset.rule

  if (rule.kind === 'seasonal') {
    const seasonStart = getSeasonStart(todayKey)
    if (last && last >= seasonStart) {
      return { tone: 'ok', text: t('vaccine.status.doneSeason'), lastDate: last }
    }
    const month = Number(todayKey.slice(5, 7))
    const inCampaign = month >= 10 || month <= 2
    return inCampaign
      ? { tone: 'todo', text: t('vaccine.status.dueSeason'), lastDate: last }
      : { tone: 'info', text: t('vaccine.status.nextCampaign'), lastDate: last }
  }

  if (rule.kind === 'doses') {
    if (doses.length >= rule.count) {
      return { tone: 'ok', text: t('vaccine.status.complete'), lastDate: last }
    }
    if (doses.length === 0) return { tone: 'todo', text: t('vaccine.status.discuss') }
    const due = addDays(last!, rule.intervalDays)
    const daysLeft = diffDays(todayKey, due)
    return {
      tone: daysLeft <= 0 ? 'todo' : 'info',
      text:
        daysLeft <= 0
          ? t('vaccine.status.doseDue', { n: doses.length + 1 })
          : t('vaccine.status.doseAround', { n: doses.length + 1, date: formatDueDate(due) }),
      lastDate: last,
    }
  }

  if (rule.kind === 'every') {
    if (!last) return { tone: 'todo', text: t('vaccine.status.unknownBooster') }
    const due = addYears(last, rule.years)
    if (due <= todayKey) {
      return { tone: 'todo', text: t('vaccine.status.boosterDue'), lastDate: last }
    }
    return { tone: 'ok', text: t('vaccine.status.nextBooster', { year: due.slice(0, 4) }), lastDate: last }
  }

  return last
    ? { tone: 'ok', text: t('vaccine.status.done'), lastDate: last }
    : { tone: 'todo', text: t('vaccine.status.discuss') }
}
