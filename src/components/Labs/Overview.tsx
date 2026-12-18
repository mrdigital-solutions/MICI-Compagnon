import { TrendingUp } from 'lucide-react'
import { LAB_MARKERS } from '../../utils/labParser'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db } from '../../db/database'
import { useI18n } from '../../i18n'
import { bounds, keyFor, numberOf, label, status, decimal, type Reading } from '../../utils/observations'

import { usePremium } from '../../utils/premium'
import { PremiumLock } from '../Premium/PremiumLock'
import { LabChartPreview } from '../Premium/PremiumPreviews'
const pointColor = (row: Reading) =>
  ({ high: '#cf1239', low: '#2563eb', in: '#04805c', unknown: '#64748b' })[status(row)]
const tone = {
  in: 'text-emerald-800 dark:text-emerald-300',
  high: 'text-rose-700 dark:text-rose-300',
  low: 'text-blue-700 dark:text-blue-300',
  unknown: 'text-slate-700 dark:text-slate-200',
}
const tint = {
  in: 'bg-emerald-50 dark:bg-emerald-950',
  high: 'bg-rose-50 dark:bg-rose-950',
  low: 'bg-blue-50 dark:bg-blue-950',
  unknown: 'bg-slate-100 dark:bg-slate-800',
}
const symbol = { in: '✓ ', high: '↑ ', low: '↓ ', unknown: '' }
const panel =
  'bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm text-slate-800 dark:text-slate-100 space-y-3'
const chip =
  'rounded-xl text-xs px-2.5 py-2 font-semibold bg-slate-100 dark:bg-slate-800 aria-pressed:bg-teal-700 aria-pressed:text-white dark:aria-pressed:bg-teal-700'
export function Overview({ data, start }: { data: Reading[][]; start?: string }) {
  const { language } = useI18n(),
    en = language === 'en'
  const l = (fr: string, eng: string) => (en ? eng : fr)
  const [selected, pick] = useState(''),
    [only, filter] = useState(false),
    [months, zoom] = useState(0)
  const short = (d: string) => (en ? d : d.split('-').reverse().join('/'))
  const outside = (r: Reading) => ['low', 'high'].includes(status(r))
  const flagged = data.map((a) => a.at(-1)!).filter(outside).length
  const [expanded, setExpanded] = useState(!!start)
  const visible = data.filter((a) => !only || !flagged || outside(a.at(-1)!))

  const rank = ['CRP', 'Calprotectine', 'Calprotectin', 'ALAT', 'ASAT', 'GGT']
  const order = (m: Reading) => {
    const i = rank.indexOf(label(m))
    return i < 0 ? 100 : i
  }
  const sorted = [...data].sort((a, b) => order(a[0]) - order(b[0]))
  const current =
    data.find((a) => keyFor(a[0]) === selected) ??
    sorted.find((a) => a.some((m) => Number.isFinite(numberOf(m.value)))) ??
    sorted[0]
  if (!current) return null
  const list = sorted.filter((a) => visible.includes(a))
  return (
    <>
      {!start && selected === ALL ? (
        <AllTrends options={sorted} choose={pick} months={months} zoom={zoom} />
      ) : !start && (
        <Trend
          key={keyFor(current[0]) + months}
          rows={current}
          options={sorted}
          choose={pick}
          months={months}
          zoom={zoom}
        />
      )}
      <section className={panel}>
        <div className="flex items-center justify-between gap-1">
          <h3 className="font-bold text-sm">
            {l('Derniers résultats', 'Latest results')} · {data.length}
          </h3>
          {flagged > 0 && (
            <button className={chip} aria-pressed={only} onClick={() => filter(!only)}>
              {only ? l('Tout', 'All') : l('Hors limites', 'Out of range') + ' (' + flagged + ')'}
            </button>
          )}
        </div>
        <table className="w-full table-fixed text-left text-xs [overflow-wrap:anywhere]">
          <thead className="text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 [&_th]:py-2 [&_th]:pl-1 text-[13px]">
            <tr>
              <th className="w-[36%]">{l('Marqueur', 'Test')}</th>
              <th className="w-[37%]">{l('Résultat', 'Result')}</th>
              <th>{l('Référence', 'Range')}</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, expanded ? undefined : 4).map((a) => {
              const m = a.at(-1)!,
                prev = a.at(-2),
                k = keyFor(m)
              return (
                <tr key={k} className="border-t border-slate-100 dark:border-slate-700">
                  <td className="py-2 pr-1">
                    {start ? (
                      <b>{label(m)}</b>
                    ) : (
                      <button
                        className="text-teal-700 dark:text-teal-300 text-left font-bold py-1 underline decoration-dotted underline-offset-4"
                        onClick={() => {
                          pick(k)
                          zoom(0)
                          document.getElementById('evolution')?.scrollIntoView({ block: 'start' })
                        }}
                      >
                        {label(m)}
                      </button>
                    )}
                    <small className="block">{short(m.date)}</small>
                    {start && m.date < start && <small>{l('Avant la période', 'Before period')}</small>}
                  </td>
                  <td className="pr-1">
                    <strong className={tone[status(m)] + ' text-sm'}>
                      {symbol[status(m)]}
                      {decimal(m.value)}
                    </strong>{' '}
                    {m.unit}
                    {start && prev && (
                      <small className="block">
                        {short(prev.date)} · {decimal(prev.value)}
                      </small>
                    )}
                  </td>
                  <td>{m.ref ? decimal(m.ref) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {list.length > 4 && (
          <button
            className={chip + ' w-full'}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? l('Réduire', 'Collapse')
              : l('Afficher les ' + list.length + ' résultats', 'Show all ' + list.length + ' results')}
          </button>
        )}
        {list.some((a) => !a.at(-1)!.ref) && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {l('— Référence du laboratoire indisponible', '— Lab range unavailable')}
          </p>
        )}
      </section>
    </>
  )
}
/** Valeur spéciale du choix de marqueur : tous les marqueurs sur un même graphique. */
const ALL = '*'
/** Couleurs bien distinctes, une par marqueur dans la vue « Tous ». */
const PALETTE = ['#0d9488', '#e11d48', '#d97706', '#2563eb', '#7c3aed', '#059669', '#db2777', '#0891b2', '#65a30d', '#9333ea', '#ea580c', '#475569']
const numericSeries = (options: Reading[][]) =>
  options.filter((a) => a.some((m) => Number.isFinite(numberOf(m.value))))

function MarkerChips({
  options,
  current,
  choose,
}: {
  options: Reading[][]
  current: string
  choose: (s: string) => void
}) {
  const en = useI18n().language === 'en'
  const rest = options.slice(5)
  return (
    <div className="flex flex-wrap gap-1">
      {numericSeries(options).length > 1 && (
        <button
          className={chip + ' !rounded-full aria-pressed:!bg-teal-600'}
          aria-pressed={current === ALL}
          onClick={() => choose(ALL)}
        >
          {en ? 'All markers' : 'Tous les marqueurs'}
        </button>
      )}
      {options.slice(0, 5).map(([m]) => (
        <button
          key={keyFor(m)}
          className={chip + ' max-w-full break-words !rounded-full aria-pressed:!bg-teal-600'}
          aria-pressed={keyFor(m) === current}
          onClick={() => choose(keyFor(m))}
        >
          {label(m)}
          {options.some(([n]) => label(m) === label(n) && m.unit !== n.unit) ? ' (' + m.unit + ')' : ''}
        </button>
      ))}
      {rest.length > 0 && (
        <select
          aria-label={en ? 'Other markers' : 'Autres marqueurs'}
          className={chip + ' max-w-full'}
          value={rest.some((a) => keyFor(a[0]) === current) ? current : ''}
          onChange={(e) => choose(e.target.value)}
        >
          <option disabled value="">
            {en ? '+ More' : '+ Autres'}
          </option>
          {rest.map(([m]) => (
            <option key={keyFor(m)} value={keyFor(m)}>
              {label(m)} ({m.unit})
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

/**
 * Tous les marqueurs sur un même graphique, chacun de sa couleur. Les unités étant différentes,
 * chaque résultat est rapporté à la limite haute du labo : 1 = la limite, 2 = deux fois la limite.
 */
function AllTrends({
  options,
  choose,
  months,
  zoom,
}: {
  options: Reading[][]
  choose: (s: string) => void
  months: number
  zoom: (m: number) => void
}) {
  const en = useI18n().language === 'en',
    premium = usePremium()
  const locale = en ? 'en-GB' : 'fr-FR'
  const lastDate = Math.max(...options.flatMap((a) => a.map((m) => Date.parse(m.date))))
  const from = new Date(lastDate)
  from.setUTCMonth(from.getUTCMonth() - months)
  const used = new Set<string>()
  const series = numericSeries(options)
    .map((a) => {
      const latest = a.at(-1)!
      const hi = bounds(latest.ref)?.hi
      const marker = LAB_MARKERS.find((_, i) => keyFor(latest).startsWith('#' + i + '|'))
      const points = a
        .map((m) => ({ ...m, x: Date.parse(m.date), y: numberOf(m.value) }))
        .filter((m) => Number.isFinite(m.y) && m.y > 0 && (!months || m.x >= from.getTime()))
        .map((m) => ({ ...m, ratio: hi ? m.y / hi : NaN }))
      return { key: keyFor(latest), name: label(latest), latest, hi, points, preferred: marker?.color }
    })
    .filter((s) => s.points.length > 0)
  const shown = series.filter((s) => s.hi && s.hi > 0)
  const skipped = series.filter((s) => !s.hi || s.hi <= 0)
  const colored = shown.map((s, i) => {
    const color =
      s.preferred && !used.has(s.preferred) ? s.preferred : (PALETTE.find((c) => !used.has(c)) ?? PALETTE[i % PALETTE.length])
    used.add(color)
    return { ...s, color }
  })
  const ratios = colored.flatMap((s) => s.points.map((p) => p.ratio))
  const xs = colored.flatMap((s) => s.points.map((p) => p.x))
  const all = [-2, -1, 0, 1, 2, 3].flatMap((e) => [1, 1.5, 2, 3, 5, 7].map((m) => m * 10 ** e))
  const lo = Math.min(...ratios, 1),
    hi = Math.max(...ratios, 1) * 1.15
  const ticks = all.filter(
    (t) => t >= (all.filter((u) => u <= lo).at(-1) ?? all[0]) && t <= (all.find((u) => u >= hi) ?? all.at(-1)!),
  )
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    pad = (maxX - minX) * 0.06 || 86400000
  const fmt = (x: number) =>
    new Date(x).toLocaleDateString(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: '2-digit' })
  const ratioText = (r: number) => '×' + r.toLocaleString(locale, { maximumSignificantDigits: 2 })

  return (
    <section id="evolution" className={panel + ' scroll-mt-48 lg:scroll-mt-32'}>
      <div className="flex items-center gap-2">
        <TrendingUp size={17} className="shrink-0 text-teal-600" />
        <h3 className="font-bold text-sm break-words">
          {en ? 'Trend · All markers' : 'Évolution · Tous les marqueurs'}
        </h3>
      </div>
      <MarkerChips options={options} current={ALL} choose={choose} />

      {!premium ? (
        <PremiumLock feature="labCharts" compact preview={<LabChartPreview />} />
      ) : (
        <>
          <div className="flex gap-2">
            {[3, 6, 12, 0].map((n) => (
              <button key={n} className={chip} aria-pressed={months === n} onClick={() => zoom(n)}>
                {n ? n + (en ? ' mo' : ' mois') : en ? 'All' : 'Tout'}
              </button>
            ))}
          </div>
          {colored.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {en
                ? 'No marker with a lab upper limit on this period.'
                : 'Aucun marqueur avec une limite haute du labo sur cette période.'}
            </p>
          ) : (
            <>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {en
                  ? 'Each result is compared with its lab upper limit: on the orange line = at the limit, ×2 = twice the limit. Logarithmic scale.'
                  : 'Chaque résultat est comparé à la limite haute du labo : sur la ligne orange = à la limite, ×2 = deux fois la limite. Échelle logarithmique.'}
              </p>
              <div className="aspect-[16/9] max-h-[26rem] min-h-72 w-full">
                <ResponsiveContainer>
                  <LineChart margin={{ top: 16, right: 18, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#cbd5e1" opacity={0.6} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="x"
                      type="number"
                      domain={[minX - pad, maxX + pad]}
                      allowDuplicatedCategory={false}
                      tickFormatter={(x) =>
                        new Date(x).toLocaleDateString(locale, { day: '2-digit', month: 'short', timeZone: 'UTC' })
                      }
                      minTickGap={24}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      dataKey="logRatio"
                      type="number"
                      domain={[Math.log10(ticks[0]), Math.log10(ticks.at(-1)!)]}
                      ticks={ticks.map(Math.log10)}
                      interval={0}
                      width={44}
                      tickFormatter={(n: number) => ratioText(10 ** n)}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <ReferenceLine y={0} stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 4" />
                    <Tooltip
                      labelFormatter={(x) => fmt(Number(x))}
                      formatter={(_v, name, item) => [
                        <span key={String(name)} style={{ fontWeight: 800 }}>
                          {decimal(item.payload.value)} {item.payload.unit} ({ratioText(item.payload.ratio)})
                        </span>,
                        name,
                      ]}
                      contentStyle={{ fontSize: 12, borderRadius: 14, border: '1px solid #e2e8f0' }}
                    />
                    {colored.map((s) => (
                      <Line
                        key={s.key}
                        data={s.points.map((p) => ({ ...p, logRatio: Math.log10(p.ratio) }))}
                        dataKey="logRatio"
                        name={s.name}
                        type="monotone"
                        stroke={s.color}
                        strokeWidth={2.5}
                        isAnimationActive={false}
                        dot={{ r: 4, fill: s.color, stroke: 'white', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {colored.map((s) => (
                  <li key={s.key}>
                    <button
                      type="button"
                      onClick={() => choose(s.key)}
                      className="w-full flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="font-semibold min-w-0 flex-1 break-words">{s.name}</span>
                      <b className={tone[status(s.latest)]}>
                        {symbol[status(s.latest)]}
                        {decimal(s.latest.value)} {s.latest.unit}
                      </b>
                    </button>
                  </li>
                ))}
              </ul>
              {skipped.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {en ? 'Not shown (no lab upper limit): ' : 'Non affichés (sans limite haute du labo) : '}
                  {skipped.map((s) => s.name).join(', ')}
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

function Trend({
  options,
  choose,
  rows,
  months,
  zoom,
}: {
  options: Reading[][]
  choose: (s: string) => void
  rows: Reading[]
  months: number
  zoom: (m: number) => void
}) {
  const en = useI18n().language === 'en',
    premium = usePremium()
  const done = useLiveQuery(() => db.injections.where('status').equals('done').toArray(), [])
  const latest = rows.at(-1)!,
    end = new Date(latest.date + 'T00:00:00Z'),
    start = new Date(end)
  start.setUTCMonth(start.getUTCMonth() - months)
  const data = rows
    .map((r) => ({ ...r, x: Date.parse(r.date), y: numberOf(r.value) }))
    .filter((r) => Number.isFinite(r.y) && (!months || r.x >= start.getTime()))
  const b = bounds(latest.ref),
    uniform = data.every((p) => p.ref === latest.ref)
  const values = data.map((p) => p.y)

  // Valeurs loin de zéro (hémoglobine 11 à 14, plaquettes…) : l'axe commence près des valeurs,
  // sinon la courbe paraît plate. Sinon l'axe part de zéro.
  const tight = Math.min(...values, uniform ? (b?.lo ?? Infinity) : Infinity)
  const tightMax = Math.max(...values, uniform ? (b?.hi ?? -Infinity) : -Infinity)
  const zoomIn = tight > 0 && tightMax > tight && tight > (tightMax - tight) * 0.5
  const min = zoomIn
    ? tight - (tightMax - tight) * 0.25
    : Math.min(...values, uniform ? (b?.lo ?? Infinity) : Infinity, 0)
  const max = Math.max(...values, uniform ? (b?.hi ?? -Infinity) : -Infinity, 0)
  const rawStep = (max - min || 1) / 7
  const scale = 10 ** Math.floor(Math.log10(rawStep))
  const step = ([1, 2, 2.5, 5, 10].find((n) => n * scale >= rawStep) ?? 10) * scale
  const low = Math.floor(min / step) * step,
    high = zoomIn
      ? Math.ceil((max + (max - min) * 0.15) / step) * step
      : Math.ceil((max * 1.15 || step) / step) * step
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) =>
    Number((low + i * step).toPrecision(12)),
  )
  const first = data[0]
  const change =
    first && first.y > 0 && first.date !== latest.date && Number.isFinite(numberOf(latest.value))
      ? (numberOf(latest.value) - first.y) / first.y
      : undefined

  const fmt = (x: number) =>
    new Date(x).toLocaleDateString(en ? 'en-GB' : 'fr-FR', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    })
  const marker = LAB_MARKERS.find((_, i) => keyFor(latest).startsWith('#' + i + '|'))
  const color = marker?.color ?? '#0d9488'
  // Compress only the upper tail. Preserve a linear scale up to twice the lab limit.
  const pivot =
    uniform && b?.hi && b.hi > 0 && low === 0 && high >= 4 * b.hi && values.some((v) => v <= 2 * b.hi!)
      ? 2 * b.hi
      : 0
  // Valeurs toutes positives sur une grande plage : échelle logarithmique (graduations régulières,
  // lisible du premier au dernier résultat). Sinon, l'ancienne échelle resserrée ou l'échelle linéaire.
  const logMode = pivot > 0 && values.every((v) => v > 0)
  const logTicks = logMode
    ? (() => {
        const all = [-2, -1, 0, 1, 2, 3, 4, 5].flatMap((e) =>
          [1, 1.5, 2, 3, 5, 7].map((m) => m * 10 ** e),
        )
        const lo = Math.min(...values, uniform && b?.lo && b.lo > 0 ? b.lo : Infinity)
        const hi = Math.max(...values, uniform && b?.hi ? b.hi : 0) * 1.1
        const from = all.filter((t) => t <= lo).at(-1) ?? all[0]
        const to = all.find((t) => t >= hi) ?? all.at(-1)!
        return all.filter((t) => t >= from && t <= to)
      })()
    : []
  const bottom = logMode ? logTicks[0] : low
  const top = logMode ? logTicks.at(-1)! : high
  // Give each doubling above the pivot 9% of the linear segment’s height.
  const upperStep = pivot * 0.09
  const plot = (v: number) =>
    logMode ? Math.log10(v) : pivot && v > pivot ? pivot + upperStep * Math.log2(v / pivot) : v
  const actual = (v: number) =>
    logMode ? 10 ** v : pivot && v > pivot ? pivot * 2 ** ((v - pivot) / upperStep) : v
  const axisTicks = logMode
    ? logTicks
    : pivot
      ? [
          0,
          pivot / 4,
          pivot / 2,
          pivot * 0.75,
          pivot,
          ...Array.from(
            { length: Math.min(2, Math.floor(Math.log2(high / pivot) / 2)) },
            (_, i) => pivot * 4 ** (i + 1),
          ),
        ]
      : ticks
  // Points régulièrement espacés (et non à l'échelle du temps) : plus rapprochés, la baisse entre deux
  // mesures se voit mieux. Les dates restent écrites sous chaque point.
  const spaced = data.length > 1
  const plotted = data.map((p, i) => ({ ...p, position: plot(p.y), pos: spaced ? i : p.x }))
  const spread = (t: number) => {
    if (!spaced || t <= data[0].x) return spaced ? 0 : t
    if (t >= data[data.length - 1].x) return data.length - 1
    const i = data.findIndex((p, k) => k > 0 && t <= p.x)
    return i - 1 + (t - data[i - 1].x) / (data[i].x - data[i - 1].x)
  }
  const dateAt = (v: number) => (spaced ? data[Math.min(data.length - 1, Math.max(0, Math.round(v)))].x : v)

  const [pickedDate, setPickedDate] = useState('')
  const focused = plotted.find((p) => p.date === pickedDate) ?? plotted.at(-1)
  const focusedIndex = focused ? plotted.indexOf(focused) : -1
  const difference = (i: number) =>
    (data[i].y - data[i - 1].y).toLocaleString(en ? 'en-GB' : 'fr-FR', {
      maximumSignificantDigits: 4,
      signDisplay: 'exceptZero',
    })
  const alternate =
    options.find((a) => label(a[0]) === 'CRP' && a.some((m) => Number.isFinite(numberOf(m.value)))) ??
    options.find((a) => a.some((m) => Number.isFinite(numberOf(m.value))))
  const limits = rows.filter(
    (m) => !Number.isFinite(numberOf(m.value)) && (!months || Date.parse(m.date) >= start.getTime()),
  )
  const dates = (done ?? [])
    .map((d) => Date.parse(d.actualDate ?? d.scheduledDate))
    .filter((x) => x >= data[0]?.x && x <= (data.at(-1)?.x ?? 0))
  return (
    <section id="evolution" className={panel + ' scroll-mt-48 lg:scroll-mt-32'}>
      <div className="flex items-center gap-2">
        <TrendingUp size={17} className="shrink-0 text-teal-600" />
        <h3 className="font-bold text-sm break-words">
          {en ? 'Trend' : 'Évolution'} · {label(latest)}
        </h3>
        <span className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-full">
          {uniform && b ? (en ? 'Ref. ' : 'Réf. ') + decimal(latest.ref) + ' ' : ''}
          {latest.unit}
        </span>
      </div>
      <MarkerChips options={options} current={keyFor(latest)} choose={choose} />

      {!premium ? (
        <PremiumLock feature="labCharts" compact preview={<LabChartPreview />} />
      ) : (
        <>
          <div className="flex gap-2">
            {[3, 6, 12, 0].map((n) => (
              <button key={n} className={chip} aria-pressed={months === n} onClick={() => zoom(n)}>
                {n ? n + (en ? ' mo' : ' mois') : en ? 'All' : 'Tout'}
              </button>
            ))}
          </div>
          {data.length ? (
            <>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className={'p-3 rounded-xl ' + tint[status(latest)]}>
                  <span className="font-semibold">{en ? 'Latest result' : 'Dernier résultat'}</span>
                  <div className={'font-extrabold text-xl break-words ' + tone[status(latest)]}>
                    {symbol[status(latest)]}
                    {decimal(latest.value)} <span className="text-xs">{latest.unit}</span>
                  </div>
                  {fmt(Date.parse(latest.date))}
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <span className="font-semibold">{en ? 'Change' : 'Évolution'}</span>
                  <div className="text-xl font-extrabold">
                    {change === undefined
                      ? '—'
                      : change.toLocaleString(en ? 'en-GB' : 'fr-FR', {
                          style: 'percent',
                          maximumFractionDigits: 1,
                          signDisplay: 'exceptZero',
                        })}
                  </div>
                  {change === undefined
                    ? en
                      ? 'Not comparable'
                      : 'Non comparable'
                    : (en ? 'Since ' : 'Depuis le ') + fmt(first.x)}
                </div>
              </div>
              {data.length === 1 && (
                <p className="text-xs">
                  {en ? 'One exact result on this interval.' : 'Une seule mesure exacte sur cette période.'}
                </p>
              )}
              {logMode ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {en
                    ? 'Logarithmic scale: each step multiplies the value'
                    : 'Échelle logarithmique : chaque graduation multiplie la valeur'}
                </p>
              ) : (
                pivot > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {en ? 'Compressed scale above ' : 'Échelle resserrée au-dessus de '}
                    {decimal(String(pivot))} {latest.unit}
                  </p>
                )
              )}
              <div className="aspect-[16/9] max-h-[26rem] min-h-72 w-full">
                <ResponsiveContainer>
                  <LineChart data={plotted} margin={{ top: 22, right: 18, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#cbd5e1" opacity={0.6} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="pos"
                      type="number"
                      domain={
                        spaced
                          ? [-0.35, data.length - 1 + 0.35]
                          : [data[0].x - 86400000, data[0].x + 86400000]
                      }
                      ticks={plotted.map((p) => p.pos)}
                      minTickGap={6}
                      tickFormatter={(x) =>
                        new Date(dateAt(x)).toLocaleDateString(en ? 'en-GB' : 'fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          timeZone: 'UTC',
                        })
                      }
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      domain={[plot(bottom), plot(top)]}
                      ticks={axisTicks.map(plot)}
                      interval={0}
                      width={48}
                      tickFormatter={(n: number) =>
                        actual(n).toLocaleString(en ? 'en-GB' : 'fr-FR', { maximumSignificantDigits: 3 })
                      }
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    {b && uniform && (
                      <>
                        <ReferenceArea
                          y1={logMode ? plot(b.lo && b.lo > 0 ? b.lo : bottom) : (b.lo ?? low)}
                          y2={plot(b.hi ?? top)}
                          fill="#10b981"
                          fillOpacity={0.13}
                        />
                        {[b.lo, b.hi].map(
                          (v, i) =>
                            v != null &&
                            (!logMode || v > 0) && (
                              <ReferenceLine
                                key={i}
                                y={plot(v)}
                                stroke="#f59e0b"
                                strokeWidth={1.5}
                                strokeDasharray="4 4"
                              />
                            ),
                        )}{' '}
                      </>
                    )}
                    {dates.map((x, i) => (
                      <ReferenceLine key={i} x={spread(x)} stroke="#8b5cf6" strokeDasharray="4 3" />
                    ))}
                    {focused && data.length > 1 && (
                      <ReferenceLine
                        x={focused.pos}
                        stroke={color}
                        strokeOpacity={0.48}
                        strokeDasharray="3 4"
                      />
                    )}
                    <Tooltip
                      labelFormatter={(x) => fmt(dateAt(Number(x)))}
                      formatter={(_value, _name, item) => [
                        <span key="v" style={{ color: pointColor(item.payload), fontWeight: 800 }}>
                          {decimal(item.payload.value)} {latest.unit}
                        </span>,
                        label(latest),
                      ]}
                      contentStyle={{
                        color: '#134e4a',
                        fontSize: 12,
                        borderRadius: 14,
                        border: '1px solid #e2e8f0',
                      }}
                    />
                    <Line
                      dataKey="position"
                      name={label(latest)}
                      type="monotone"
                      stroke={color}
                      strokeWidth={3}
                      isAnimationActive={false}
                      dot={(p) => (
                        <g
                          key={p.index}
                          onClick={() => setPickedDate(p.payload.date)}
                          className="cursor-pointer"
                        >
                          {(data.length <= 5 || p.payload.date === focused?.date) && (
                            <text
                              x={p.cx}
                              y={(p.cy ?? 0) - 12}
                              textAnchor="middle"
                              fill={pointColor(p.payload)}
                              strokeWidth={3}
                              strokeLinejoin="round"
                              paintOrder="stroke"
                              className="stroke-white dark:stroke-slate-900"
                              fontSize={13}
                              fontWeight={800}
                            >
                              {decimal(p.payload.value)}
                            </text>
                          )}
                          {p.payload.date === focused?.date && (
                            <circle cx={p.cx} cy={p.cy} r={11} fill={pointColor(p.payload)} opacity={0.18} />
                          )}
                          <circle
                            cx={p.cx}
                            cy={p.cy}
                            r={p.payload.date === focused?.date ? 6 : 5}
                            fill={pointColor(p.payload)}
                            strokeWidth={2}
                            stroke="white"
                          />
                        </g>
                      )}
                      activeDot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              {data.length > 1 && (
                <div
                  className="flex overflow-x-auto gap-1 pb-1"
                  aria-label={en ? 'Results by date' : 'Résultats par date'}
                >
                  {data.map((p, i) => (
                    <button
                      type="button"
                      aria-pressed={focused?.date === p.date}
                      onClick={() => setPickedDate(p.date)}
                      key={i}
                      className={
                        'aria-pressed:ring-2 ring-inset ring-teal-600 flex-1 min-w-[84px] rounded-xl text-center p-2 ' +
                        tint[status(p)]
                      }
                    >
                      <span className="block text-xs">{fmt(p.x)}</span>
                      <b className={'text-base ' + tone[status(p)]}>
                        {symbol[status(p)]}
                        {decimal(p.value)}
                      </b>
                    </button>
                  ))}
                </div>
              )}
              {focusedIndex > 0 && (
                <div
                  aria-live="polite"
                  className="text-xs flex justify-between gap-2 items-center rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  <span>
                    {en ? 'Change' : 'Écart'} · {fmt(data[focusedIndex - 1].x)} → {fmt(data[focusedIndex].x)}
                  </span>
                  <strong className="text-sm whitespace-nowrap">
                    {difference(focusedIndex)} {latest.unit}
                  </strong>
                </div>
              )}
              <p className="text-sm font-bold">
                {uniform && b && (
                  <span className="inline-block w-6 border-t-2 border-dashed border-amber-500 mr-2 align-middle" />
                )}
                {uniform
                  ? latest.ref
                    ? (en ? 'Lab range ' : 'Référence du labo ') + decimal(latest.ref) + ' ' + latest.unit
                    : en
                      ? 'No lab range'
                      : 'Sans référence du laboratoire'
                  : en
                    ? 'Ranges vary across dates'
                    : 'Références variables selon la date'}
                {dates.length > 0 && (en ? ' · Purple: recorded doses' : ' · Violet : prises enregistrées')}
              </p>
            </>
          ) : (
            <div className="space-y-3 text-sm">
              <p>
                {en
                  ? 'The arrow shows the direction from the reported limit. The exact value is unknown.'
                  : 'La flèche indique de quel côté de la limite se situe le résultat. La valeur exacte est inconnue.'}
              </p>
              {limits.map((m, i) => {
                const below = /^[<≤]/.test(m.value)
                return (
                  <div key={i} className="rounded-xl bg-slate-50 dark:bg-slate-800 text-center py-3">
                    <b>
                      {fmt(Date.parse(m.date))} · {decimal(m.value)} {m.unit}
                    </b>
                    <div
                      aria-hidden="true"
                      className="mt-2 grid grid-rows-2 text-teal-700 dark:text-teal-300 text-3xl"
                    >
                      <div className="border-b border-dashed border-slate-500">{!below && '↑'}</div>
                      <div>{below && '↓'}</div>
                    </div>
                  </div>
                )
              })}
              {alternate && (
                <button
                  className={chip}
                  onClick={() => {
                    choose(keyFor(alternate[0]))
                    zoom(0)
                  }}
                >
                  {en ? 'Show graph for ' : 'Voir le graphique · '}
                  {label(alternate[0])}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
