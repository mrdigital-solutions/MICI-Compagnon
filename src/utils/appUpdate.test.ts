import { describe, expect, it } from 'vitest'
import { shouldShowUpdate } from './appUpdate'

const base = { snoozedDay: null, today: '2027-01-10', closedStatus: null } as const

describe('bulle de mise à jour', () => {
  it("ne s'affiche que s'il y a une mise à jour", () => {
    expect(shouldShowUpdate({ ...base, status: 'none' })).toBe(false)
    expect(shouldShowUpdate({ ...base, status: 'available' })).toBe(true)
  })

  it('« Plus tard » la ramène le lendemain', () => {
    expect(shouldShowUpdate({ ...base, status: 'available', snoozedDay: '2027-01-10' })).toBe(false)
    expect(shouldShowUpdate({ ...base, status: 'available', snoozedDay: '2027-01-09' })).toBe(true)
  })

  it('suit le téléchargement et le redémarrage même après « Mettre à jour »', () => {
    const asked = { ...base, snoozedDay: '2027-01-10' }
    expect(shouldShowUpdate({ ...asked, status: 'downloading' })).toBe(true)
    expect(shouldShowUpdate({ ...asked, status: 'ready' })).toBe(true)
    expect(shouldShowUpdate({ ...asked, status: 'failed' })).toBe(true)
  })

  it("une étape fermée ne revient pas, mais l'étape suivante s'affiche", () => {
    expect(shouldShowUpdate({ ...base, status: 'downloading', closedStatus: 'downloading' })).toBe(false)
    expect(shouldShowUpdate({ ...base, status: 'ready', closedStatus: 'downloading' })).toBe(true)
  })
})
