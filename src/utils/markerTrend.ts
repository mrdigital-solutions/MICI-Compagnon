import { numberOf, type Reading } from './observations'

// Keep limits as annotations. Never connect the line through an unknown result.
export function markerTrend(rows: Reading[], since: string) {
  const samples = rows.filter((m) => m.date >= since)
  const latest = rows.at(-1)!
  const first = samples[0] ?? latest
  const duration = Date.parse(latest.date) - Date.parse(first.date)
  const values = samples.map((m) => numberOf(m.value)).filter(Number.isFinite)
  const min = Math.min(...values),
    max = Math.max(...values)
  const points = samples.map((m) => {
    const v = numberOf(m.value)
    return {
      m,
      x: duration ? (Date.parse(m.date) - Date.parse(first.date)) / duration : 0.5,
      y: !Number.isFinite(v) ? null : max === min ? 0.5 : (max - v) / (max - min),
    }
  })
  return { first, latest, min, max, points }
}
