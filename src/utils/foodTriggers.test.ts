import { describe, expect, it } from 'vitest'
import type { DailyEntry } from '../types'
import { addDays } from './dateUtils'
import { analyzeFoodTriggers, isDifficultDay } from './foodTriggers'

function entry(date: string, extra: Partial<DailyEntry> = {}): DailyEntry {
  return {
    date,
    digestivePain: 0,
    jointPain: 0,
    fatigue: 0,
    feverOrInfection: false,
    tags: [],
    notes: '',
    updatedAt: '',
    ...extra,
  }
}

/** Jours consécutifs à partir du 1er mars 2026. */
function days(specs: Partial<DailyEntry>[]): DailyEntry[] {
  return specs.map((s, i) => entry(addDays('2026-03-01', i), s))
}

describe('isDifficultDay', () => {
  it('reconnaît une journée difficile', () => {
    expect(isDifficultDay(entry('2026-03-01', { digestivePain: 3 }))).toBe(true)
    expect(isDifficultDay(entry('2026-03-01', { stoolConsistency: 'liquide' }))).toBe(true)
    expect(isDifficultDay(entry('2026-03-01', { bloodInStools: true }))).toBe(true)
    expect(isDifficultDay(entry('2026-03-01', { stoolCount: 6 }))).toBe(true)
    expect(isDifficultDay(entry('2026-03-01', { digestivePain: 2, stoolCount: 3 }))).toBe(false)
  })
})

describe('analyzeFoodTriggers', () => {
  it('repère un aliment suivi de lendemains difficiles', () => {
    const bad = { digestivePain: 4 }
    const data = days([
      { suspectedFoods: ['Café'] }, bad,
      { suspectedFoods: ['Café'] }, bad,
      { suspectedFoods: ['Café'] }, bad,
      {}, {}, {}, {}, {}, {},
    ])
    const result = analyzeFoodTriggers(data)
    expect(result.pairs).toBe(11)
    const cafe = result.foods.find((f) => f.food === 'Café')!
    expect(cafe.occurrences).toBe(3)
    expect(cafe.difficultNext).toBe(3)
    expect(cafe.level).toBe('likely')
    expect(result.foods[0].food).toBe('Café')
  })

  it("ignore les jours sans lendemain renseigné et réclame assez d'occurrences", () => {
    const data = [
      entry('2026-03-01', { suspectedFoods: ['Épicé'] }),
      entry('2026-03-02', { digestivePain: 5 }),
      entry('2026-03-10', { suspectedFoods: ['Épicé'] }), // pas de 11 mars
    ]
    const result = analyzeFoodTriggers(data)
    expect(result.pairs).toBe(1)
    expect(result.foods).toEqual([
      { food: 'Épicé', occurrences: 1, difficultNext: 1, rate: 1, level: 'few' },
    ])
  })

  it("ne compte qu'une fois un aliment saisi en français et en anglais", () => {
    const data = days([{ suspectedFoods: ['Café', 'Coffee'] }, {}])
    const result = analyzeFoodTriggers(data)
    expect(result.foods).toHaveLength(1)
    expect(result.foods[0].occurrences).toBe(1)
  })

  it("ne signale rien quand l'aliment ne fait pas mieux que la moyenne", () => {
    const bad = { digestivePain: 4 }
    const sugar = ['Sucre']
    // Noté tous les jours : sa part de lendemains difficiles est exactement la moyenne
    const data = days([
      { suspectedFoods: sugar },
      { suspectedFoods: sugar, ...bad },
      { suspectedFoods: sugar },
      { suspectedFoods: sugar },
      { suspectedFoods: sugar, ...bad },
      { suspectedFoods: sugar },
      { suspectedFoods: sugar },
    ])
    const sucre = analyzeFoodTriggers(data).foods[0]
    expect(sucre.level).toBe('none')
  })
})
