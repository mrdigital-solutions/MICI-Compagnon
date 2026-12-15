import { describe, expect, it } from 'vitest'
import { GRACE_MS, applyServerState, isLicenseActive, needsWebCheck, webPremiumEnabled } from './webPremium'

const NOW = Date.UTC(2026, 11, 20)
const license = (until: number | null) => ({ session: 'cs_test_x', plan: 'monthly', until, renews: true, checkedAt: NOW })

describe('Premium web (Stripe)', () => {
  it("interrupteur éteint : rien n'est vendu ni vérifié sur le web", () => {
    expect(webPremiumEnabled()).toBe(false)
    expect(needsWebCheck()).toBe(false)
  })

  it('actif jusqu’à la fin payée, plus le délai de grâce', () => {
    expect(isLicenseActive(null, NOW)).toBe(false)
    expect(isLicenseActive(license(NOW + 1), NOW)).toBe(true)
    expect(isLicenseActive(license(NOW - GRACE_MS + 1), NOW)).toBe(true)
    expect(isLicenseActive(license(NOW - GRACE_MS), NOW)).toBe(false)
  })

  it('à vie : ne finit jamais, même hors connexion', () => {
    expect(isLicenseActive(license(null), NOW * 2)).toBe(true)
  })

  it('réponse du serveur : reçu gardé, ou effacé si Premium est terminé', () => {
    expect(applyServerState('cs', { premium: false }, NOW)).toBeNull()
    expect(applyServerState('cs', { premium: true, offre: 'lifetime', fin: null }, NOW)?.until).toBeNull()
    expect(applyServerState('cs', { premium: true, offre: 'yearly', fin: NOW + 5, renouvelle: true }, NOW)).toEqual({
      session: 'cs', plan: 'yearly', until: NOW + 5, renews: true, checkedAt: NOW,
    })
  })
})
