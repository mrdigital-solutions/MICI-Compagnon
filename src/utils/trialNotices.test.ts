import { describe, expect, it } from 'vitest'
import { pickTrialNotice } from './trialNotices'

describe('messages de l’essai gratuit', () => {
  it('rien tant que l’essai n’a pas démarré (site web, ou stockage indisponible)', () => {
    expect(pickTrialNotice({ started: false, ended: false, daysLeft: 0, seen: {} })).toBeNull()
  })

  it('bienvenue à la première ouverture, une seule fois', () => {
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 10, seen: {} })).toBe('welcome')
    expect(
      pickTrialNotice({ started: true, ended: false, daysLeft: 9, seen: { welcome: true } }),
    ).toBeNull()
  })

  it('rappel 2 jours avant la fin, une seule fois', () => {
    const seen = { welcome: true }
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 3, seen })).toBeNull()
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 2, seen })).toBe('ending')
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 1, seen })).toBe('ending')
    expect(
      pickTrialNotice({ started: true, ended: false, daysLeft: 1, seen: { welcome: true, ending: true } }),
    ).toBeNull()
  })

  it('la bienvenue passe avant le rappel si la personne n’a pas ouvert l’appli depuis longtemps', () => {
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 1, seen: {} })).toBe('welcome')
  })

  it('message de fin une seule fois, même si les autres n’ont jamais été vus', () => {
    expect(pickTrialNotice({ started: true, ended: true, daysLeft: 0, seen: {} })).toBe('ended')
    expect(
      pickTrialNotice({ started: true, ended: true, daysLeft: 0, seen: { ended: true } }),
    ).toBeNull()
  })

  it('Premium payé pendant l’essai : plus aucun message', () => {
    expect(pickTrialNotice({ started: true, ended: false, daysLeft: 0, seen: {} })).toBeNull()
    expect(
      pickTrialNotice({ started: true, ended: false, daysLeft: 0, seen: { welcome: true } }),
    ).toBeNull()
  })
})
