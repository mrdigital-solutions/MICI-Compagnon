import { describe, expect, it } from 'vitest'
import {
  markPlayMigrationAnswer,
  markPlayMigrationShown,
  PLAY_MIGRATION_DONE_DAYS,
  shouldShowPlayMigration,
} from './playMigration'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2027, 0, 10, 9)

describe('bulle Google Play', () => {
  it("s'affiche à chaque ouverture", () => {
    expect(shouldShowPlayMigration(undefined, NOW)).toBe(true)
    const shown = markPlayMigrationShown(undefined, NOW)
    expect(shouldShowPlayMigration(shown, NOW + 60_000)).toBe(true)
  })

  it('« Plus tard » la ramène à la prochaine ouverture', () => {
    const later = markPlayMigrationAnswer(undefined, 'later', NOW)
    expect(later.done).toBe(false)
    expect(shouldShowPlayMigration(later, NOW + 60_000)).toBe(true)
  })

  it("« C'est fait » ne la ramène qu'un mois plus tard", () => {
    const done = markPlayMigrationAnswer(undefined, 'done', NOW)
    expect(done.done).toBe(true)
    expect(shouldShowPlayMigration(done, NOW + 10 * DAY)).toBe(false)
    expect(shouldShowPlayMigration(done, NOW + PLAY_MIGRATION_DONE_DAYS * DAY)).toBe(true)
    expect(markPlayMigrationShown(done, NOW).done).toBe(true)
  })
})
