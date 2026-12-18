import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import {
  db,
  DEFAULT_SETTINGS,
  initializeInjectionSchedule,
  markInjectionDone,
  shiftInjectionAndRecalculate,
  parseBackupJson,
} from '../db/database'
import { buildNativeReminders } from './notifications'
import { buildInjectionIcs } from './icsCalendar'
import { buildMedicalReport, formatReportAsText } from './reportGenerator'
import { buildTipSequence } from './wellnessTips'
import { readCare } from './care'
const care = readCare(
  { route: 'infusion', role: 'parent', week: true, time: '08:15', facility: 'Centre test', unit: 'HDJ' },
  '',
)
const treatmentName = 'Remicade / Infliximab'
describe('IV appointment', () => {
  it('retains the route, schedules 28 days, shifts and confirms without pens', async () => {
    await db.settings.put({ ...DEFAULT_SETTINGS, penStock: 8, pensPerDose: 2 })
    await initializeInjectionSchedule({ care, treatmentName, nextInjectionDate: '2027-01-02', cycleDays: 28 })
    const list = () => db.injections.where('status').equals('planned').sortBy('scheduledDate')
    const [first, second] = await list()
    expect(second.scheduledDate).toBe('2027-01-30')
    expect((await list()).every((i) => !i.site && !i.site2)).toBe(true)
    await shiftInjectionAndRecalculate({ injectionId: first.id!, shiftDays: 2, reason: 'test' })
    const [moved] = await list()
    expect(moved.scheduledDate).toBe('2027-01-04')
    await markInjectionDone({
      injectionId: moved.id!,
      actualDate: moved.scheduledDate,
      site: 'ventre_droite',
    })
    const settings = (await db.settings.get('default'))!
    expect(settings.penStock).toBe(8)
    expect((await list())[0].scheduledDate).toBe('2027-02-01')
    const injections = await db.injections.toArray()
    expect(injections.every((i) => !i.site && !i.site2)).toBe(true)
    expect(
      parseBackupJson(
        JSON.stringify({ data: { settings: [settings], injections, labResults: [], dailyEntries: [] } }),
      ).settings[0].care,
    ).toEqual(care)
    const r = buildMedicalReport({
      settings,
      injections,
      startDate: '2027-01-01',
      endDate: '2027-01-31',
      dailyEntries: [],
      labResults: [],
    })
    expect(formatReportAsText(r)).toContain('Perfusions réalisées')
    expect(r.doneInjections).toHaveLength(1)
  })
  it('includes the venue, J-7, J-1 and day of visit in reminders and calendar', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      care,
      treatmentName,
      reminderDayBefore: true,
      reminderSameDay: true,
    }
    const record = { scheduledDate: '2027-01-10', status: 'planned' as const, doseMg: 0, createdAt: '' }
    const reminders = buildNativeReminders(record, settings, 0)
    expect(reminders.map((r) => new Date(r.at).getDate())).toEqual([3, 9, 10])
    expect(reminders.every((r) => r.body.includes('Centre test') && !r.body.includes('stylo'))).toBe(true)
    const ics = buildInjectionIcs(record, treatmentName, '09:00', new Date(), false, settings)
    expect(ics).toContain('DTSTART:20270110T081500')
    expect(ics).toContain('LOCATION:Centre test')
    expect(ics).toContain('TRIGGER:-P7D')
    expect(
      buildTipSequence({ settings, today: record.scheduledDate, injections: [record] }).some((t) =>
        /stylo|frigo/i.test(t.text),
      ),
    ).toBe(false)
  })
})
