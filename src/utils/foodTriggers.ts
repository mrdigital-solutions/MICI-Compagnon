import { storedFood } from '../i18n/dataLabels'
import type { DailyEntry } from '../types'
import { addDays } from './dateUtils'

/**
 * Aliments déclencheurs (Premium) : pour chaque aliment noté un jour J,
 * la part des lendemains (J+1) difficiles, comparée à la moyenne de tous les lendemains.
 * Simple indication statistique, jamais un diagnostic.
 */

export type TriggerLevel = 'likely' | 'possible' | 'none' | 'few'

export interface FoodTrigger {
  /** Valeur enregistrée (français pour les aliments proposés) */
  food: string
  /** Jours où l'aliment est noté ET où le lendemain est renseigné */
  occurrences: number
  /** Parmi eux, lendemains difficiles */
  difficultNext: number
  /** difficultNext / occurrences */
  rate: number
  level: TriggerLevel
}

export interface FoodTriggerAnalysis {
  /** Couples (jour, lendemain renseigné) analysés */
  pairs: number
  /** Part des lendemains difficiles sur tous les couples */
  baseline: number
  foods: FoodTrigger[]
}

/** Nombre minimal d'occurrences pour se prononcer sur un aliment. */
export const MIN_OCCURRENCES = 3

/** Journée difficile : douleurs digestives ≥ 3, selles liquides, sang ou 6 selles et plus. */
export function isDifficultDay(e: DailyEntry): boolean {
  return (
    e.digestivePain >= 3 ||
    e.stoolConsistency === 'liquide' ||
    e.bloodInStools === true ||
    (e.stoolCount ?? 0) >= 6
  )
}

const LEVEL_ORDER: Record<TriggerLevel, number> = { likely: 0, possible: 1, none: 2, few: 3 }

export function analyzeFoodTriggers(entries: DailyEntry[]): FoodTriggerAnalysis {
  const byDate = new Map(entries.map((e) => [e.date, e]))
  let pairs = 0
  let difficultPairs = 0
  const stats = new Map<string, { occurrences: number; difficultNext: number }>()

  for (const e of entries) {
    const next = byDate.get(addDays(e.date, 1))
    if (!next) continue
    const difficult = isDifficultDay(next)
    pairs++
    if (difficult) difficultPairs++
    // Ensemble : un même aliment saisi en deux langues ne compte qu'une fois par jour
    for (const food of new Set((e.suspectedFoods ?? []).map(storedFood))) {
      const s = stats.get(food) ?? { occurrences: 0, difficultNext: 0 }
      s.occurrences++
      if (difficult) s.difficultNext++
      stats.set(food, s)
    }
  }

  const baseline = pairs > 0 ? difficultPairs / pairs : 0
  const foods = Array.from(stats.entries()).map(([food, s]): FoodTrigger => {
    const rate = s.occurrences > 0 ? s.difficultNext / s.occurrences : 0
    let level: TriggerLevel
    if (s.occurrences < MIN_OCCURRENCES) level = 'few'
    else if (s.difficultNext >= 2 && rate >= 0.5 && rate >= baseline + 0.25) level = 'likely'
    else if (s.difficultNext >= 2 && rate >= baseline + 0.1) level = 'possible'
    else level = 'none'
    return { food, occurrences: s.occurrences, difficultNext: s.difficultNext, rate, level }
  })

  foods.sort(
    (a, b) =>
      LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.rate - a.rate || b.occurrences - a.occurrences,
  )
  return { pairs, baseline, foods }
}
