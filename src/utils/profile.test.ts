import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, parseBackupJson } from '../db/database'
import { buildMedicalReport, formatReportAsText } from './reportGenerator'
import { modulesFor, type Profile } from './profile'

const day = {
  date: '2026-11-03',
  digestivePain: 0,
  jointPain: 3,
  fatigue: 1,
  feverOrInfection: false,
  tags: [],
  notes: '',
  updatedAt: '',
  details: { minutes: 25, pain: { lumbar: 4 }, signs: ['walking'] },
}
function report(profiles: Profile[], crohnLogged = false) {
  return buildMedicalReport({
    settings: { ...DEFAULT_SETTINGS, profiles },
    dailyEntries: [{ ...day, crohnLogged }],
    startDate: '2026-11-01',
    endDate: '2026-11-30',
    labResults: [],
    injections: ['2026-11-01', '2026-11-15'].map((scheduledDate, i) => ({
      id: i + 1,
      status: 'done',
      scheduledDate,
      actualDate: scheduledDate,
      doseMg: 80,
      site: 'cuisse_gauche',
      createdAt: '',
    })),
  })
}
describe('Health profiles', () => {
  it('keeps the general journal but does not assume Crohn', () => {
    expect(modulesFor([]).digestive).toBe(true)
    expect(report([]).hbi).toBeUndefined()
  })
  it('combines modules and restricts estimates to explicit Crohn days', () => {
    expect(modulesFor(['spa', 'crohn', 'psoriasis'])).toMatchObject({
      joint: true,
      digestive: true,
      skin: true,
    })
    expect(report(['crohn']).hbi).toBeUndefined()
    expect(report(['crohn', 'spa'], true).hbi?.points).toHaveLength(1)
    expect(report(['rch'], true).hbi).toBeUndefined()
  })
  it('keeps the score history of days logged before health profiles', () => {
    const { details: _details, ...old } = day
    const params = {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      labResults: [],
      injections: [],
    }
    const restored = parseBackupJson(
      JSON.stringify({
        data: { dailyEntries: [old], settings: [DEFAULT_SETTINGS], labResults: [], injections: [] },
      }),
    ).dailyEntries
    for (const dailyEntries of [[old], restored]) {
      const build = (profiles: Profile[]) =>
        buildMedicalReport({ ...params, dailyEntries, settings: { ...DEFAULT_SETTINGS, profiles } })
      expect(build(['crohn']).hbi?.points).toHaveLength(1)
      expect(build(['rch']).hbi).toBeUndefined()
    }
  })
  it('leaves digestive peaks out when digestive tracking is hidden', () => {
    const build = (profiles: Profile[]) =>
      buildMedicalReport({
        settings: { ...DEFAULT_SETTINGS, profiles },
        dailyEntries: [{ ...day, digestivePain: 5, jointPain: 0 }],
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        labResults: [],
        injections: [],
      })
    expect(build(['spa']).peakDays).toHaveLength(0)
    expect(build(['crohn']).peakDays).toHaveLength(1)
  })
  it('counts only logged days in a completed cycle', () => {
    const r = report(['spa'])
    expect(r.cycleLines[0]).toContain('1/14')
    expect(r.digestive).toBe(false)
    expect(formatReportAsText(r)).toContain('25 min')
    expect(formatReportAsText(r)).toContain('4/5')
  })
  it('preserves new fields on restore, ignoring invalid values', () => {
    const data = parseBackupJson(
      JSON.stringify({
        data: {
          dailyEntries: [day],
          settings: [{ ...DEFAULT_SETTINGS, profiles: ['spa', 'unknown', 'spa'] }],
          labResults: [],
          injections: [],
        },
      }),
    )
    expect(data.settings[0].profiles).toEqual(['spa'])
    expect(data.dailyEntries[0].details).toEqual(day.details)
  })
})
it('restores personal conditions without duplicates or inferred Crohn scores', () => {
  const data = parseBackupJson(
    JSON.stringify({
      data: {
        dailyEntries: [],
        settings: [
          {
            ...DEFAULT_SETTINGS,
            profiles: [
              'custom:skin:Eczéma',
              'custom:joint:  eczéma ',
              'custom:joint:Lupus',
              'custom:unknown:test',
              'custom:general:  ',
            ],
          },
        ],
        labResults: [],
        injections: [],
      },
    }),
  )
  const ids = data.settings[0].profiles!
  expect(ids).toEqual(['custom:skin:Eczéma', 'custom:joint:Lupus'])
  expect(modulesFor(ids)).toMatchObject({ joint: true, skin: true, crohn: false, digestive: false })
  expect(formatReportAsText(report(ids))).toContain('Eczéma')
  expect(report(ids, true).hbi).toBeUndefined()
})
