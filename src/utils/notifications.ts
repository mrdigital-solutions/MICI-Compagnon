import { infusionInfo, type Care } from './care'
import type { AppSettings, Appointment, InjectionRecord } from '../types'
import { diffDays, getTodayKey } from './dateUtils'
import { getSiteLabel } from '../db/database'
import { getLanguage, t } from '../i18n'
import { displayTreatment } from '../i18n/dataLabels'
import { isOralTreatment } from './treatment'
import { getNative, requestNativeNotificationPermission, type NativeReminder } from './native'

const NOTIF_STORAGE_KEY = 'crohn_suivi_last_notif_date'
// Chemin relatif : l'application est servie dans un sous-dossier sur GitHub Pages
const NOTIF_ICON = './pwa-192x192.png'

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && (Boolean(getNative()) || 'Notification' in window)
}

/** État de l'autorisation : "granted", "denied", "default" ou "unsupported". */
export function getNotificationPermission(): string {
  const native = getNative()
  if (native) return native.notificationPermission()
  return isNotificationSupported() ? Notification.permission : 'unsupported'
}

export async function requestNotificationPermission(): Promise<string> {
  if (getNative()) return await requestNativeNotificationPermission()
  if (!isNotificationSupported()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  return await Notification.requestPermission()
}

/** "AAAA-MM-JJ" + minutes depuis minuit → date locale, décalée de `dayOffset` jours. */
function reminderTime(dateKey: string, minutes: number, dayOffset: number): number {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d + dayOffset, Math.floor(minutes / 60), minutes % 60).getTime()
}

/**
 * Version Android : programme les rappels J-1 et Jour J avec de vraies alarmes,
 * qui s'affichent même quand l'application est fermée.
 */
export function buildNativeReminders(
  nextInjection: InjectionRecord | undefined,
  settings: AppSettings,
  now: number = Date.now(),
): NativeReminder[] {
  if (!nextInjection) return []
  const minutes = parseReminderHour(settings.reminderHour)
  const sameDay =
    settings.care?.route === 'infusion' && settings.care.time
      ? Math.min(minutes, parseReminderHour(settings.care.time))
      : minutes
  const list: NativeReminder[] = []
  if (settings.care?.route === 'infusion' && settings.care.week) {
    list.push({
      id: 3,
      at: reminderTime(nextInjection.scheduledDate, minutes, -7),
      ...buildReminderText(nextInjection, settings.treatmentName, 7, false, settings.care),
    })
  }
  if (settings.reminderDayBefore) {
    const { title, body } = buildReminderText(
      nextInjection,
      settings.treatmentName,
      1,
      settings.pensPerDose === 2,
      settings.care,
    )
    list.push({ id: 1, at: reminderTime(nextInjection.scheduledDate, minutes, -1), title, body })
  }
  if (settings.reminderSameDay) {
    const { title, body } = buildReminderText(
      nextInjection,
      settings.treatmentName,
      0,
      settings.pensPerDose === 2,
      settings.care,
    )
    list.push({ id: 2, at: reminderTime(nextInjection.scheduledDate, sameDay, 0), title, body })
  }
  return list.filter((r) => r.at > now)
}

/** Identifiants des alarmes de rendez-vous : 1000 + 2 × rang (veille), + 1 (jour même). */
const APPOINTMENT_ALARM_BASE = 1000
const MAX_APPOINTMENT_ALARMS = 40

/**
 * Rappels des examens et rendez-vous (Premium) : la veille à l'heure des rappels,
 * et le jour même (à l'heure des rappels, ou 2 h avant si le rendez-vous est plus tôt).
 */
export function buildAppointmentReminders(
  appointments: Appointment[] | undefined,
  settings: AppSettings,
  now: number = Date.now(),
): NativeReminder[] {
  const minutes = parseReminderHour(settings.reminderHour)
  const records = [...(appointments ?? [])]
  if (settings.quickReminders === true) {
    for (const [kind, date] of [
      ['gastro', settings.nextDoctorAppointment],
      ['prise_de_sang', settings.nextLabDate],
    ] as const) {
      if (date && !records.some((a) => a.kind === kind && a.date === date && a.reminder))
        records.push({ id: 'quick-' + kind, kind, date, reminder: true })
    }
  }
  const upcoming = records
    .filter((a) => a.reminder)
    .sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))
    .filter((a) => reminderTime(a.date, 24 * 60 - 1, 0) > now)
    .slice(0, MAX_APPOINTMENT_ALARMS)
  const list: NativeReminder[] = []
  upcoming.forEach((a, i) => {
    const kind = a.label?.trim()
      ? `${t(`appt.kind.${a.kind}`)} (${a.label.trim()})`
      : t(`appt.kind.${a.kind}`)
    const details = [a.time ? t('appt.at', { time: a.time }) : '', a.place?.trim() ?? '']
      .filter(Boolean)
      .join(' · ')
    const body = details || t('appt.notifDefault')
    const id = APPOINTMENT_ALARM_BASE + 2 * i
    list.push({ id, at: reminderTime(a.date, minutes, -1), title: t('appt.notifTomorrow', { kind }), body })
    const sameDay = a.time ? Math.min(minutes, Math.max(0, parseReminderHour(a.time) - 120)) : minutes
    list.push({
      id: id + 1,
      at: reminderTime(a.date, sameDay, 0),
      title: t('appt.notifToday', { kind }),
      body,
    })
  })
  return list.filter((r) => r.at > now)
}

/** "09:30" → nombre de minutes depuis minuit (9 h par défaut si invalide). */
export function parseReminderHour(value?: string): number {
  const match = value?.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return 9 * 60
  const h = Math.min(23, Number(match[1]))
  const m = Math.min(59, Number(match[2]))
  return h * 60 + m
}

function readMarker(): string | null {
  try {
    return localStorage.getItem(NOTIF_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeMarker(marker: string): void {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, marker)
  } catch {
    // Stockage indisponible (navigation privée) : on ignore
  }
}

/** Texte du rappel, dans la langue de l'application. */
export function buildReminderText(
  injection: InjectionRecord,
  treatmentName: string,
  daysUntil: number,
  /** 2 stylos par prise : le site est annoncé comme une paire (« les deux cuisses ») */
  twoPens = false,
  care?: Care,
): { title: string; body: string } {
  if (care?.route === 'infusion') {
    const en = getLanguage() === 'en'
    const when =
      daysUntil === 7
        ? en
          ? 'in 7 days'
          : 'dans 7 jours'
        : daysUntil === 1
          ? en
            ? 'tomorrow'
            : 'demain'
          : en
            ? 'today'
            : 'aujourd’hui'
    return {
      title: (en ? 'Infusion ' : 'Perfusion ') + when,
      body: [displayTreatment(treatmentName), infusionInfo(care)].filter(Boolean).join(' · '),
    }
  }
  const kind = care?.route ?? (isOralTreatment(treatmentName) ? 'oral' : 'injection')
  const day = daysUntil === 0 ? 'today' : 'tomorrow'
  return {
    title: t(`notif.${day}Title.${kind}`, { treatment: displayTreatment(treatmentName) }),
    body: t(`notif.${day}Body.${kind}`, { site: getSiteLabel(injection.site, twoPens) }),
  }
}

/**
 * Affiche le rappel J-1 / Jour J si l'heure de rappel choisie est passée.
 * Limite : sans serveur de notifications push, le rappel ne s'affiche
 * que lorsque l'application est ouverte (ou rouverte) ce jour-là.
 */
export async function triggerLocalReminderIfNeeded(
  nextInjection: InjectionRecord | undefined,
  settings: AppSettings,
  now: Date = new Date(),
  appointmentReminders = false,
): Promise<void> {
  const native = getNative()
  if (native) {
    try {
      const reminders = buildNativeReminders(nextInjection, settings, now.getTime())
      if (appointmentReminders || settings.quickReminders === true) {
        reminders.push(
          ...buildAppointmentReminders(
            appointmentReminders ? settings.appointments : [],
            settings,
            now.getTime(),
          ),
        )
      }
      native.scheduleReminders(JSON.stringify(reminders))
    } catch {
      // Programmation impossible : le rappel à l'ouverture ci-dessous reste actif
    }
  }
  if (!nextInjection || !isNotificationSupported() || getNotificationPermission() !== 'granted') {
    return
  }

  const minutesNow = now.getHours() * 60 + now.getMinutes()

  const today = getTodayKey()
  const daysUntil = diffDays(today, nextInjection.scheduledDate)

  const normalHour = parseReminderHour(settings.reminderHour)
  const dueHour =
    daysUntil === 0 && settings.care?.route === 'infusion' && settings.care.time
      ? Math.min(normalHour, parseReminderHour(settings.care.time))
      : normalHour
  if (minutesNow < dueHour) return
  const shouldNotifyDayBefore = settings.reminderDayBefore && daysUntil === 1
  const shouldNotifySameDay = settings.reminderSameDay && daysUntil === 0

  if (
    !shouldNotifyDayBefore &&
    !shouldNotifySameDay &&
    !(settings.care?.route === 'infusion' && settings.care.week && daysUntil === 7)
  )
    return

  const marker = `${today}:${daysUntil}`
  if (readMarker() === marker) return

  const { title, body } = buildReminderText(
    nextInjection,
    settings.treatmentName,
    daysUntil,
    settings.pensPerDose === 2,
    settings.care,
  )

  try {
    if (native) {
      // L'alarme a pu être manquée (téléphone éteint) : on prévient à l'ouverture
      native.notify(title, body)
    } else if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      await reg.showNotification(title, {
        body,
        icon: NOTIF_ICON,
        badge: NOTIF_ICON,
        tag: `mici-reminder-${today}`,
      })
    } else {
      new Notification(title, { body, icon: NOTIF_ICON })
    }
    writeMarker(marker)
  } catch {
    // Ignore notification display errors in restricted webviews
  }
}
