import type { LabResult } from '../types'
import { LAB_MARKERS, type ParsedLabDraft } from './labParser'
import { getLanguage, t } from '../i18n'
export type Measure = { name: string; unit: string; value: string; ref: string }
export type Reading = Measure & { date: string }
export type Status = 'low' | 'high' | 'in' | 'unknown'
export const vocabulary = [
  'CRP|Protéine C réactive|C-reactive protein',
  'Calprotectine|Calprotectine fécale|Calprotectin',
  'ALAT|TGP|ALT',
  'ASAT|TGO|AST',
  'GGT|Gamma GT',
  'Leucocytes|Globules blancs|WBC',
  'Hématies|Globules rouges|RBC',
  'VGM|MCV',
  'Hémoglobine|Hb|HGB|Hemoglobin',
  'Hématocrite|HCT|Hematocrit',
  'Plaquettes|Thrombocytes|PLT|Platelets',
  'TCMH|MCH',
  'CCMH|MCHC',
  'Neutrophiles|Neutrophils',
  'Lymphocytes',
  'Monocytes',
  'Éosinophiles|Eosinophils',
  'Basophiles|Basophils',
  'VS|Vitesse de sédimentation|ESR',
  'Fibrinogène|Fibrinogen',
  'Ferritine|Ferritin',
  'Fer sérique|Fer|Serum iron',
  'Transferrine|Transferrin',
  'Saturation de la transferrine|CST|Transferrin saturation',
  'Vitamine B12|Vitamin B12',
  'Vitamine B9|Folates',
  'Vitamine D|25-OH vitamine D|Vitamin D',
  'Bilirubine totale|Total bilirubin',
  'Phosphatases alcalines|PAL|ALP',
  'Albumine|Albumin',
  'Créatinine|Creatinine',
  'DFG|DFG estimé|eGFR',
  'Urée|Urea',
  'Sodium',
  'Potassium',
  'Calcium',
  'Chlorures|Chloride',
  'Cholestérol non-HDL|Non-HDL cholesterol',
  'Capacité de fixation du fer|CTF|Total iron-binding capacity',
  'Magnésium|Magnesium',
  'Glycémie|Glucose',
  'HbA1c',
  'Cholestérol total|Total cholesterol',
  'Cholestérol HDL|HDL',
  'Cholestérol LDL|LDL',
  'Triglycérides|Triglycerides',
  'Infliximab',
  'Anticorps anti-infliximab|Anti-infliximab antibodies',
  'Adalimumab',
  'Anticorps anti-adalimumab|Anti-adalimumab antibodies',
].map((s) => s.split('|'))
const fold = (s: string) =>
  s.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ')
const index = (name: string) => vocabulary.findIndex((a) => a.some((n) => fold(n) === fold(name)))
export const unitKey = (s: string) =>
  s
    .trim()
    .replace(/1[.,]73\s*m[²2]/g, '1,73m²')
    .replace(/μ/g, 'µ')
    .replace(/\s/g, '')
export const keyFor = (m: Measure) =>
  (index(m.name) < 0 ? fold(m.name) : '#' + index(m.name)) + '|' + unitKey(m.unit)
export const label = (m: Measure) => {
  const i = index(m.name)
  if (i < 0) return m.name
  if (i < 8) return t(('lab.' + LAB_MARKERS[i].key + '.short') as 'lab.crp.short')
  return getLanguage() === 'en' ? vocabulary[i].at(-1)! : vocabulary[i][0]
}
export const numberOf = (s: string) => Number(s.replace(',', '.'))
export const decimal = (s: string) =>
  getLanguage() === 'en' ? s.replaceAll(',', '.') : s.replaceAll('.', ',')
const num = '[+-]?\\d+(?:[.,]\\d+)?'
const valuePattern = new RegExp('^(?:[<>]=?|[≤≥])?\\s*' + num + '$')
const between = new RegExp('^(' + num + ')\\s*(?:-|–|—|à|to)\\s*(' + num + ')$', 'i')
const one = new RegExp('^(<=|>=|≤|≥|<|>)\\s*(' + num + ')$')
export function bounds(ref: string) {
  const s = ref.trim(),
    r = s.match(between),
    v = s.match(one)
  if (r && numberOf(r[1]) <= numberOf(r[2])) return { lo: numberOf(r[1]), hi: numberOf(r[2]), strict: false }
  if (v) {
    const n = numberOf(v[2])
    return {
      lo: /[>≥]/.test(v[1]) ? n : undefined,
      hi: /[<≤]/.test(v[1]) ? n : undefined,
      strict: v[1] === '<' || v[1] === '>',
    }
  }
}
export function status(m: Measure): Status {
  const b = bounds(m.ref),
    v = numberOf(m.value)
  if (!b || !Number.isFinite(v) || !m.value.trim()) return 'unknown'
  if (b.lo != null && (v < b.lo || (b.strict && v === b.lo))) return 'low'
  if (b.hi != null && (v > b.hi || (b.strict && v === b.hi))) return 'high'
  return 'in'
}
export function stateText(m: Measure) {
  const en = getLanguage() === 'en'
  return {
    high: en ? 'High' : 'Haut',
    low: en ? 'Low' : 'Bas',
    in: en ? 'In range' : 'Dans l’intervalle',
    unknown: m.ref ? (en ? 'Check' : 'À vérifier') : en ? 'No range' : 'Sans réf.',
  }[status(m)]
}
export function valid(m: Measure) {
  return (
    !!m.name.trim() &&
    !!m.unit.trim() &&
    valuePattern.test(m.value.trim()) &&
    (!m.ref.trim() || !!bounds(m.ref))
  )
}
export function cleanMeasures(raw: unknown): Measure[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (m) => m && ['name', 'unit', 'ref', 'value'].every((k) => typeof m[k] === 'string') && valid(m),
  )
}
export function measures(result: ParsedLabDraft) {
  const rows = cleanMeasures(result.measures)
  LAB_MARKERS.forEach((meta, i) => {
    const v = result[meta.key]
    if (v !== undefined && Number.isFinite(v) && !rows.some((m) => index(m.name) === i))
      rows.push({ name: vocabulary[i][0], value: String(v), unit: meta.unit, ref: '' })
  })
  return rows
}
export function withMeasures(draft: ParsedLabDraft, rows: Measure[]) {
  const next = { ...draft, measures: rows }
  LAB_MARKERS.forEach((meta, i) => {
    const m = rows.find((m) => index(m.name) === i && unitKey(m.unit) === unitKey(meta.unit))
    next[meta.key] = m && Number.isFinite(numberOf(m.value)) ? numberOf(m.value) : undefined
  })
  return next
}
export function series(labs: LabResult[]) {
  const map = new Map<string, Reading[]>()
  for (const lab of [...labs].sort((a, b) => a.date.localeCompare(b.date)))
    for (const m of measures(lab)) {
      const k = keyFor(m),
        arr = map.get(k) ?? []
      arr.push({ ...m, date: lab.date })
      map.set(k, arr)
    }
  return [...map.values()].sort((a, b) => b.at(-1)!.date.localeCompare(a.at(-1)!.date))
}
// Result rows are marked [AC]. Exclude narrative thresholds and the previous-result column.
function labLines(text: string) {
  const lines = text
    .replace(/−/g, '-')
    .replace(/Capacité totale de fixation en fer de la\s+transferrine/gi, 'CTF')
    .replace(/Coefficient de saturation en fer de la transferrine\s+\[AC\]/gi, 'CST [AC]')
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
  const structured = lines.some((s) => /\[AC\]/.test(s))
  const result: string[] = []
  for (const [i, s] of lines.entries()) {
    const cal = /^Calprotectine\s*\(\d+\)$/i.test(s)
    if (!s.includes('[AC]') && !cal) {
      if (!structured && !/^DFG\s*[<>≤≥].*\s\(/i.test(s)) result.push(s)
      continue
    }
    let [name, body] = s.split('[AC]').map((t) => t.trim())
    if (!body) {
      const next = lines[i + 1] ?? ''
      body = /^\(.*\)$/.test(next) ? (lines[i + 2] ?? '') : next
    }
    if (!/^[<>≤≥\d]/.test(body)) continue
    name = name
      .replace(/\./g, '')
      .replace(/\s*\(.*\)$/, '')
      .trim()
      .replace(/^Estimation du DFG selon la formule CKD-EPI$/i, 'DFG')
      .replace(/^HBA1c - Hémoglobine glyquée$/i, 'HbA1c')
      .replace(/^Vitamine D 25 OH$/i, 'Vitamine D')
      .replace(/ sérique$| à jeun$| calculé$/i, '')
      .replace(/^Phosphatase alcaline$/i, 'PAL')
      .replace(/^Chlore$/i, 'Chlorures')
      .replace(/^\s*Polynucléaires /i, '')
    if (!name || index(name) < 0) continue
    const pair = body.match(/^(\d+(?:[.,]\d+)?\s*%)\s+(\d.*G\/L.*)$/i)
    if (pair) result.push(name + ' ' + pair[1], name + ' ' + pair[2])
    else result.push(name + ' ' + body)
  }
  return { lines: result, structured }
}
export function extractMeasures(text: string, parsed: ParsedLabDraft) {
  const { lines, structured } = labLines(text),
    rows: Measure[] = []
  const units = 'mL/min(?:/1[.,]73\\s*m[²2])?|(?:[a-zA-Zµμ]+|10\\^?\\d+)\\s*/\\s*(?:[a-zA-Zµμ]+)|%|pg|fL|mm'
  const row = new RegExp(
    '^\\s*[:.·*|\\s]*(?:[HL*]\\s*)?((?:[<>]=?|[≤≥])?\\s*' +
      num +
      ')\\s*[*HL]?\\s*(' +
      units +
      ')(?=\\s|$|[([])(.*)$',
    'i',
  )
  const interval = new RegExp(
    '^\\s*(?:réf\\.?|normes?|référence[s]?|reference range)?\\s*[:([|*\\s]*((?:[<>]=?|[≤≥])\\s*' +
      num +
      '|' +
      num +
      '\\s*(?:-|–|—|à|to)\\s*' +
      num +
      ')(?=$|[\\s)\\]])',
    'i',
  )
  for (const line of lines) {
    const s = line
      .trim()
      .replace(/^polynucl[ée]aires\s+/i, '')
      .replace(/\s+/g, ' ')
    for (const aliases of vocabulary) {
      const match = aliases.find((a) => fold(s).startsWith(fold(a)) && row.test(s.slice(a.length)))
      if (!match) continue
      const [, v, unit, tail] = s.slice(match.length).match(row)!
      const ref = tail.match(interval)?.[1] ?? ''
      const m = { name: aliases[0], value: v.trim(), unit: unitKey(unit), ref: bounds(ref) ? ref : '' }
      if (!rows.some((x) => keyFor(x) === keyFor(m))) rows.push(m)
      break
    }
  }
  if (!structured)
    for (const m of measures(parsed)) if (!rows.some((x) => index(x.name) === index(m.name))) rows.push(m)
  return rows
}
