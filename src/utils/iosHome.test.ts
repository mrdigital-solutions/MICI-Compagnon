import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isIosHomeDue, snoozeIosHome } from './iosHome'

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2026, 11, 16, 9).getTime()

describe('bulle « écran d’accueil » sur iPhone', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    })
  })

  it('s’affiche la première fois', () => {
    expect(isIosHomeDue(NOW)).toBe(true)
  })

  it('« Plus tard » : revient au bout d’une semaine', () => {
    snoozeIosHome('later', NOW)
    expect(isIosHomeDue(NOW + 7 * DAY - 1)).toBe(false)
    expect(isIosHomeDue(NOW + 7 * DAY)).toBe(true)
  })

  it('« C’est fait » : revient au bout d’un mois si Safari est encore utilisé', () => {
    snoozeIosHome('done', NOW)
    expect(isIosHomeDue(NOW + 29 * DAY)).toBe(false)
    expect(isIosHomeDue(NOW + 30 * DAY)).toBe(true)
  })
})
