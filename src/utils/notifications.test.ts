import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import type { AppSettings, InjectionRecord } from '../types'
import { buildNativeReminders, buildAppointmentReminders } from './notifications'

const injection: InjectionRecord = {
  scheduledDate: '2026-12-10',
  status: 'planned',
  site: 'cuisse_gauche',
  doseMg: 80,
  createdAt: '2026-12-01',
}

const settings = {
  treatmentName: 'Yuflima 80 mg',
  reminderHour: '08:30',
  reminderDayBefore: true,
  reminderSameDay: true,
} as AppSettings

describe('buildNativeReminders (alarmes Android)', () => {
  it('programme la veille et le jour J à l’heure choisie', () => {
    const now = new Date(2026, 11, 5, 12, 0).getTime()
    const list = buildNativeReminders(injection, settings, now)
    expect(list.map((r) => r.id)).toEqual([1, 2])
    expect(list[0].at).toBe(new Date(2026, 11, 9, 8, 30).getTime())
    expect(list[1].at).toBe(new Date(2026, 11, 10, 8, 30).getTime())
    expect(list[0].title.length).toBeGreaterThan(0)
  })

  it('ignore les rappels déjà passés et ceux désactivés', () => {
    const now = new Date(2026, 11, 9, 9, 0).getTime()
    expect(buildNativeReminders(injection, settings, now).map((r) => r.id)).toEqual([2])
    expect(buildNativeReminders(injection, { ...settings, reminderSameDay: false }, now)).toEqual([])
    expect(buildNativeReminders(undefined, settings, now)).toEqual([])
  })
})

it('programme les deux rappels des dates rapides uniquement sur demande, sans doublon', () => {
  const now = new Date(2026, 11, 1).getTime()
  const opts = { ...settings, nextLabDate: '2026-12-10', nextDoctorAppointment: '2026-12-14' }
  expect(buildAppointmentReminders([], opts, now)).toHaveLength(0)
  const list = buildAppointmentReminders([], { ...opts, quickReminders: true }, now)
  expect(list.map((r) => new Date(r.at).getDate())).toEqual([9, 10, 13, 14])
  expect(list.every((r) => new Date(r.at).getHours() === 8 && new Date(r.at).getMinutes() === 30)).toBe(true)
  expect(
    buildAppointmentReminders(
      [{ id: 'lab', kind: 'prise_de_sang', date: opts.nextLabDate, reminder: true, time: '08:00' }],
      { ...opts, quickReminders: true },
      now,
    ),
  ).toHaveLength(4)
})
