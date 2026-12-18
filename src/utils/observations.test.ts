import { it, expect } from 'vitest'
import { extractMeasures, status, series, withMeasures } from './observations'
it('conserve les unités et compare chaque ligne avec ses propres bornes', () => {
  const date = '2026-10-10'
  const rows = extractMeasures(
    'CRP 5 mg/L < 5\nFerritine 10 µg/L 15 - 150\nAlbumine 40 g/L 40 à 50\nCRP 1 mg/dL\nFer < 2 µmol/L 3 - 10',
    { date },
  )
  expect(rows.map(status)).toEqual(['high', 'low', 'in', 'unknown', 'unknown'])
  const saved = withMeasures({ date }, rows)
  expect(saved.crp).toBe(5)
  expect(series([{ ...saved, createdAt: date }])).toHaveLength(5)
  expect(status({ ...rows[0], ref: '≤ 5' })).toBe('in')
})

it('sépare les lignes de résultats des commentaires et antériorités', () => {
  const rows = extractMeasures(
    [
      'Estimation du DFG selon la formule CKD−EPI [AC] 98 mL/min/1,73m2 92',
      'DFG < 30 mL/min/1.73 m2 (exemple).',
      'V.G.M. [AC] 88 fL (80−95) 85',
      'Monocytes [AC] 6 % 0.3 G/L (0.2−0.7) 0.4',
      'CRP (Protéine C Réactive) [AC]',
      '(Méthode)',
      '2 mg/L (< 6) 10',
    ].join('\n'),
    { date: '2026-01-01' },
  )
  expect(rows.map((m) => [m.name, m.value, m.ref])).toEqual([
    ['DFG', '98', ''],
    ['VGM', '88', '80-95'],
    ['Monocytes', '6', ''],
    ['Monocytes', '0.3', '0.2-0.7'],
    ['CRP', '2', '< 6'],
  ])
})
it('ignore les seuils explicatifs après le résultat', () => {
  const rows = extractMeasures('Calprotectine (1)\n23 μg/g (< 60) 42\n> 100 μg/g exemples', {
    date: '2026-01-01',
  })
  expect(rows).toEqual([{ name: 'Calprotectine', value: '23', unit: 'µg/g', ref: '< 60' }])
})
