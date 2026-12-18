import { markerTrend } from './markerTrend'
import type { jsPDF } from 'jspdf'
import type { MedicalReportSummary } from './reportGenerator'
import { getLanguage, t } from '../i18n'
import { decimal, label, status, stateText } from './observations'

export function renderReport(
  d: jsPDF,
  r: MedicalReportSummary,
  text: string,
  safe: (s: string) => string,
  logo?: Uint8Array,
) {
  const en = getLanguage() === 'en',
    teal = '#08675e',
    ink = '#193448',
    grey = '#50647a'
  const date = (s: string) => (en ? s : s.split('-').reverse().join('/'))
  let y = 0
  function write(s: string, x: number, h: number, size = 10, color = ink, bold = false) {
    d.setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
      .text(safe(s), x, h)
  }
  function page(title: string) {
    if (y) d.addPage()
    d.setFillColor(teal).rect(0, 0, 210, 29, 'F')
    if (logo) {
      try {
        d.setFillColor('#ffffff').circle(23, 14.5, 9.5, 'F')
        d.saveGraphicsState()
        d.circle(23, 14.5, 9, null).clip().discardPath()
        d.addImage(logo, 'PNG', 14, 5.5, 18, 18, 'brand', 'FAST')
        d.restoreGraphicsState()
      } catch {
        d.restoreGraphicsState()
        logo = undefined
        d.setFillColor(teal).rect(12, 3, 22, 23, 'F')
      }
    }
    write('MICI Compagnon', logo ? 37 : 15, 11, 10, '#b7efe2', true)
    write(title, logo ? 37 : 15, 22, 17, '#ffffff', true)
    write(date(r.startDate) + '   —   ' + date(r.endDate), 150, 21, 10, '#ffffff')
    y = 41
  }
  const heading = en ? 'Follow-up report' : 'Rapport de suivi'
  page(heading)
  let labs = false
  for (const line of text.split('\n').slice(2)) {
    if (line === t('reportText.labs')) {
      labs = true
      continue
    }
    if (!line) {
      labs = false
      y += 3
      continue
    }
    if (labs) continue
    const title = /^\d+\.|^[A-ZÀ-Ü ]{5}/.test(line)
    if (y > (title ? 262 : 278)) page(heading)
    d.setFont('helvetica', title ? 'bold' : 'normal').setFontSize(title ? 11 : 10)
    for (const part of d.splitTextToSize(safe(line), 172)) {
      if (y > 278) page(heading)
      if (title) d.setFillColor('#def4ee').roundedRect(15, y - 5.5, 180, 8, 1, 1, 'F')
      write(part, 18, y, title ? 11 : 10, title ? teal : ink, title)
      y += title ? 10 : 6
    }
  }
  if (r.painMap.length) {
    const height = Math.max(66, 15 + r.painMap.length * 6)
    if (y + height > 278) page(heading)
    write(
      en ? 'Pain by location · peak score' : 'Douleurs par zone · intensité maximale',
      16,
      y + 5,
      11,
      teal,
      true,
    )
    const px = (v: number) => 19 + v * 0.18,
      py = (v: number) => y + 10 + v * 0.18
    d.setDrawColor('#cadde0').setLineWidth(4).setLineCap('round')
    d.setFillColor('#cadde0').circle(px(80), py(22), 3.7, 'F')
    for (const sign of [-1, 1]) {
      const x = (v: number) => px(80 + sign * v)
      d.line(x(0), py(53), x(32), py(63)).line(x(32), py(63), x(49), py(145))
      d.line(x(0), py(144), x(20), py(151)).line(x(20), py(151), x(20), py(282))
    }
    d.setLineWidth(8).line(px(80), py(60), px(80), py(141)).setLineWidth(0.3)
    r.painMap.forEach((a, i) => {
      const color = a.score >= 4 ? '#b32247' : teal
      d.setFillColor(color).circle(px(a.x), py(a.y), 1.25, 'F')
      write(a.name, 60, y + 14 + i * 6, 9, ink)
      d.setFillColor('#e8eff2').rect(110, y + 11 + i * 6, 45, 3, 'F')
      d.setFillColor(color).rect(110, y + 11 + i * 6, 9 * a.score, 3, 'F')
      write(a.score + '/5', 160, y + 14 + i * 6, 9, color, true)
    })
    y += height
  }
  if (!r.readings.length) {
    if (y > 271) page(heading)
    write(t('reportText.noLabs'), 15, y, 10, grey)
    return
  }
  const xs = [17, 62, 92, 122, 155],
    widths = [42, 28, 28, 30, 37]
  function table() {
    if (y > 175) page(en ? 'Lab results' : 'Bilans biologiques')
    else {
      y += 6
      write(en ? 'Lab results' : 'Bilans biologiques', 15, y, 14, teal, true)
      y += 8
    }
    write(
      en
        ? 'Latest available by test, with the previous results. Ranges as recorded for each result.'
        : 'Dernière mesure par analyse, avec les résultats précédents. Références renseignées pour chaque bilan.',
      15,
      y,
      10,
      grey,
    )
    y += 5
    if (r.readings.some((a) => a.at(-1)!.date < r.startDate)) {
      write(
        en
          ? 'Some results predate the report period: they are shown to give the trend.'
          : 'Certains bilans sont antérieurs à la période du rapport : ils sont indiqués pour montrer l’évolution.',
        15,
        y,
        9,
        grey,
      )
      y += 5
    }
    y += 2
    d.setFillColor('#dcefe9').rect(15, y, 180, 10, 'F')
    ;(en
      ? ['Test', 'Date', 'Result', 'Range', 'Status']
      : ['Analyse', 'Date', 'Résultat', 'Référence', 'Position']
    ).forEach((v, i) => write(v, xs[i], y + 6.5, 9, teal, true))
    y += 10
  }
  table()
  const colors = { low: '#2257aa', high: '#b32247', in: teal, unknown: grey }
  for (const [i, a] of r.readings.entries()) {
    const m = a.at(-1)!,
      color = colors[status(m)]
    d.setFont('helvetica', 'bold').setFontSize(9)
    const cells = [
      label(m),
      date(m.date),
      decimal(m.value) + ' ' + m.unit,
      decimal(m.ref) || '—',
      stateText(m),
    ].map((s, j) => d.splitTextToSize(safe(s), widths[j]) as string[])
    // Historique : jusqu'aux 5 dernières valeurs, de la plus ancienne à la plus récente
    const history = a.slice(-5)
    const extra =
      history.length > 1
        ? (d.splitTextToSize(
            safe(
              (en ? 'History: ' : 'Historique : ') +
                history
                  .map((h) => decimal(h.value) + ' ' + h.unit + ' (' + date(h.date) + ')')
                  .join('  →  '),
            ),
            176,
          ) as string[])
        : []
    const h = 7 + 4 * Math.max(...cells.map((c) => c.length)) + extra.length * 4.5 + (extra.length ? 1 : 0)
    if (y + h > 279) table()
    if (i % 2 === 0) d.setFillColor('#f2f6f8').rect(15, y, 180, h, 'F')
    d.setFillColor(color).rect(15, y + 2, 0.8, h - 4, 'F')
    cells.forEach((c, j) =>
      c.forEach((v, k) =>
        write(v, xs[j], y + 7 + k * 4, 9, j === 4 || j === 2 ? color : ink, j !== 1 && j !== 3),
      ),
    )
    extra.forEach((v, k) => write(v, 17, y + h - 3 - (extra.length - 1 - k) * 4.5, 8.5, ink))
    y += h
  }
  const title = en ? 'Lab trends' : 'Évolution des marqueurs'
  for (const [i, a] of r.readings.entries()) {
    if (i % 2 === 0) {
      if (y + 62 > 279) page(title)
      else if (!i) {
        write(title, 15, y + 10, 14, teal, true)
        y += 14
      }
    }
    const { latest, first, min, max, points } = markerTrend(a, a.slice(-5)[0].date)
    const x = i % 2 ? 107 : 15
    d.setFillColor('#f2f6f8').roundedRect(x, y, 88, 49, 2, 2, 'F')
    d.setFont('helvetica', 'bold').setFontSize(9)
    const names = d.splitTextToSize(safe(label(latest) + ' · ' + latest.unit), 80) as string[]
    names.slice(0, 2).forEach((v, k) => write(v, x + 4, y + 6 + k * 4, 9, teal, true))
    write(
      (en ? 'Latest ' : 'Dernier résultat ') + decimal(latest.value),
      x + 4,
      y + 15,
      9,
      colors[status(latest)],
      true,
    )
    if (!points.length || !Number.isFinite(min)) {
      write(
        !points.length
          ? en
            ? 'Before period'
            : 'Avant la période'
          : en
            ? 'Limit only, no exact value'
            : 'Limite indiquée, valeur exacte inconnue',
        x + 4,
        y + 31,
        8,
        grey,
      )
    } else {
      for (const h of [21, 29, 37]) d.setDrawColor('#d2dee6').line(x + 19, y + h, x + 83, y + h)
      write(decimal(String(max)), x + 4, y + (min === max ? 30 : 22), 8, grey)
      if (min !== max) write(decimal(String(min)), x + 4, y + 38, 8, grey)
      points.forEach((p, k) => {
        if (p.y === null) return
        const prev = points[k - 1],
          px = x + 19 + 64 * p.x,
          py = y + 21 + 16 * p.y
        if (prev?.y != null) d.setDrawColor(teal).line(x + 19 + 64 * prev.x, y + 21 + 16 * prev.y, px, py)
        d.setFillColor(colors[status(p.m)]).circle(px, py, 1.2, 'F')
        write(decimal(p.m.value), Math.min(px - 2, x + 76), py - 2, 7, colors[status(p.m)], true)
      })
    }
    if (first.date !== latest.date) write(date(first.date), x + 4, y + 45, 8, grey)
    write(date(latest.date), x + 66, y + 45, 8, grey)
    if (i % 2) y += 53
  }
}
