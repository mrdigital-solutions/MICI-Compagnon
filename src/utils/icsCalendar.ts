import type { AppSettings } from '../types'
import { infusionInfo } from './care'
import { getSiteLabel } from '../db/database'
import { getLanguage, t } from '../i18n'
import { displayTreatment } from '../i18n/dataLabels'
import type { InjectionRecord } from '../types'
import { isOralTreatment } from './treatment'
import { saveBlob } from './native'

/** Échappe un texte selon la RFC 5545 (antislash, point-virgule, virgule, retour ligne). */
export function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Heure locale « flottante » : l'évènement reste à la même heure quel que soit le fuseau. */
function formatIcsLocal(dateKey: string, hhmm: string): string {
  return `${dateKey.replace(/-/g, '')}T${hhmm.replace(':', '')}00`
}

/** Horodatage UTC exigé pour DTSTAMP (ex. 20261118T081500Z). */
export function formatIcsUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function buildInjectionIcs(
  injection: InjectionRecord,
  treatmentName: string,
  reminderHour = '09:00',
  now: Date = new Date(),
  /** 2 stylos par prise : le site est annoncé comme une paire (« les deux cuisses ») */
  twoPens = false,
  settings?: AppSettings,
): string {
  const care = settings?.care
  const iv = care?.route === 'infusion'
  if (iv && care.time) reminderHour = care.time
  const hour = /^\d{2}:\d{2}$/.test(reminderHour) ? reminderHour : '09:00'
  const kind = care?.route === 'oral' || (!care && isOralTreatment(treatmentName)) ? 'oral' : 'injection'
  const vars = {
    treatment: displayTreatment(treatmentName),
    site: getSiteLabel(injection.site, twoPens),
  }
  const label = iv
    ? (getLanguage() === 'en' ? 'Infusion ' : 'Perfusion ') + vars.treatment
    : t(`ics.label.${kind}`, vars)
  const description = iv ? infusionInfo(care) : t(`ics.description.${kind}`, vars)
  // L'identifiant ne dépend pas de la langue : réimporter met à jour le même évènement
  const uid = `mici-compagnon-${injection.scheduledDate}-${injection.id ?? 'next'}@local`

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${t('app.name')}//${getLanguage().toUpperCase()}`,
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtcStamp(now)}`,
    `DTSTART:${formatIcsLocal(injection.scheduledDate, hour)}`,
    ...(iv
      ? ['LOCATION:' + escapeIcsText(care.facility || '')]
      : [`DTEND:${formatIcsLocal(injection.scheduledDate, addMinutes(hour, 15))}`]),
    `SUMMARY:${escapeIcsText(label)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    ...(iv && care.week
      ? [
          'BEGIN:VALARM',
          'TRIGGER:-P7D',
          'ACTION:DISPLAY',
          'DESCRIPTION:' + escapeIcsText(label),
          'END:VALARM',
        ]
      : []),
    ...(!settings || settings.reminderSameDay
      ? [
          // Rappel le jour J à l'heure choisie
          'BEGIN:VALARM',
          'TRIGGER:PT0M',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(t('ics.alarmToday', { label }))}`,
          'END:VALARM',
        ]
      : []),
    ...(!settings || settings.reminderDayBefore
      ? [
          // Rappel la veille (J-1) à la même heure (-24h)
          'BEGIN:VALARM',
          'TRIGGER:-P1D',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(t('ics.alarmTomorrow', { label }))}`,
          'END:VALARM',
        ]
      : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return icsLines.join('\r\n')
}

export function downloadInjectionIcs(
  injection: InjectionRecord,
  treatmentName: string,
  reminderHour?: string,
  twoPens = false,
  settings?: AppSettings,
): void {
  const blob = new Blob(
    [buildInjectionIcs(injection, treatmentName, reminderHour, new Date(), twoPens, settings)],
    {
      type: 'text/calendar;charset=utf-8',
    },
  )
  // Android : enregistré puis ouvert dans l'appli d'agenda
  void saveBlob(blob, t('ics.fileName', { date: injection.scheduledDate }), true)
}
