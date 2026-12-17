import type { DailyEntry } from '../types'
import { getLanguage } from '../i18n'
export const profiles = {
  crohn: ['Maladie de Crohn', 'Crohn’s disease'],
  rch: ['Rectocolite hémorragique (RCH)', 'Ulcerative colitis'],
  ibd: ['MICI indéterminée', 'IBD unclassified'],
  spa: ['Spondyloarthrite', 'Spondyloarthritis'],
  ra: ['Polyarthrite rhumatoïde', 'Rheumatoid arthritis'],
  psa: ['Rhumatisme psoriasique', 'Psoriatic arthritis'],
  psoriasis: ['Psoriasis', 'Psoriasis'],
  hs: ['Maladie de Verneuil', 'Hidradenitis suppurativa'],
  other: ['Autre maladie', 'Other condition'],
  pending: ['Diagnostic en cours', 'Under investigation'],
} as const
type Preset = keyof typeof profiles
export const keys = Object.keys(profiles) as Preset[]
export const groups = ['general', 'digestive', 'joint', 'skin'] as const
export type Group = (typeof groups)[number]
export type CustomProfile = `custom:${Group}:${string}`
export type Profile = Preset | CustomProfile
export function isCustomProfile(id: Profile): id is CustomProfile {
  return id.startsWith('custom:')
}
export function profileLabel(id: Profile, en: boolean) {
  return isCustomProfile(id) ? id.split(':').slice(2).join(':') : profiles[id][en ? 1 : 0]
}
function normal(name: string) {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ')
}
export function namedProfile(name: string, group: Group): Profile | undefined {
  const text = normal(name)
  if (!text || text.length > 80) return
  return (
    keys.find((k) => profiles[k].some((label) => label.toLowerCase() === text.toLowerCase())) ??
    `custom:${group}:${text}`
  )
}
export function cleanProfiles(value: unknown): Profile[] {
  if (!Array.isArray(value)) return []
  const result: Profile[] = keys.filter((k) => value.includes(k))
  const seen = new Set(result.map((k) => profileLabel(k, false).toLowerCase()))
  for (const raw of value) {
    if (typeof raw !== 'string' || !raw.startsWith('custom:')) continue
    const [, group, ...parts] = raw.split(':')
    if (!groups.some((g) => g === group)) continue
    const id = namedProfile(parts.join(':'), group as Group)
    if (!id) continue
    const key = profileLabel(id, false).toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      result.push(id)
    }
  }
  return result
}
export function modulesFor(ids: Profile[] = []) {
  const custom = (g: Group) => ids.some((k) => k.startsWith('custom:' + g + ':'))
  const any = (...group: Profile[]) => group.some((k) => ids.includes(k))
  return {
    digestive: custom('digestive') || !ids.length || any('crohn', 'rch', 'ibd', 'other', 'pending'),
    joint: custom('joint') || any('spa', 'ra', 'psa'),
    skin: custom('skin') || any('psoriasis', 'hs', 'psa'),
    crohn: any('crohn'),
  }
}
export const fields = [
  ['digestive', 'urgency', 'Besoin urgent d’aller aux toilettes', 'Bowel urgency'],
  ['digestive', 'mucus', 'Glaires', 'Mucus'],
  ['digestive', 'falseUrge', 'Fausses envies', 'False urges'],
  ['digestive', 'leak', 'Fuites intestinales', 'Bowel leakage'],
  ['digestive', 'bloating', 'Ballonnements', 'Bloating'],
  ['digestive', 'nausea', 'Nausées ou vomissements', 'Nausea or vomiting'],
  ['digestive', 'appetite', 'Perte d’appétit', 'Loss of appetite'],
  ['digestive', 'anal', 'Douleur anale', 'Anal pain'],
  ['crohn', 'discharge', 'Écoulement inhabituel', 'Unusual discharge'],
  ['joint', 'night', 'Réveil lié aux douleurs', 'Woken by pain'],
  ['joint', 'movement', 'Douleur soulagée en bougeant', 'Pain eased by movement'],
  ['joint', 'walking', 'Difficulté à marcher', 'Difficulty walking'],
  ['joint', 'swelling', 'Articulation gonflée', 'Joint swelling'],
  ['skin', 'itch', 'Démangeaisons', 'Itching'],
  ['skin', 'skinPain', 'Douleur cutanée', 'Skin pain'],
  ['skin', 'lesion', 'Nouvelle lésion', 'New lesion'],
] as const
export const areas = [
  ['neck', 'Nuque', 'Neck', 80, 47],
  ['shoulderL', 'Épaule gauche', 'Left shoulder', 112, 63],
  ['shoulderR', 'Épaule droite', 'Right shoulder', 48, 63],
  ['abdomen', 'Ventre', 'Abdomen', 80, 118],
  ['lumbar', 'Lombaires', 'Lower back', 80, 126],
  ['hipL', 'Hanche gauche', 'Left hip', 101, 151],
  ['hipR', 'Hanche droite', 'Right hip', 59, 151],
  ['kneeL', 'Genou gauche', 'Left knee', 99, 215],
  ['kneeR', 'Genou droit', 'Right knee', 61, 215],
  ['heelL', 'Talon gauche', 'Left heel', 101, 282],
  ['heelR', 'Talon droit', 'Right heel', 59, 282],
] as const
export type Details = {
  signs?: string[]
  minutes?: number
  pain?: Record<string, number>
}
export function cleanDetails(v: unknown): Details {
  const d = (v && typeof v === 'object' ? v : {}) as Details
  const pain: Record<string, number> = {}
  for (const [key] of areas) {
    const n = d.pain?.[key]
    if (n && Number.isInteger(n) && n >= 1 && n <= 5) pain[key] = n
  }
  return {
    signs: fields.map((f) => f[1]).filter((k) => Array.isArray(d.signs) && d.signs.includes(k)),
    minutes:
      typeof d.minutes === 'number' && Number.isInteger(d.minutes) && d.minutes >= 0 && d.minutes <= 1440
        ? d.minutes
        : undefined,
    pain,
  }
}
export type Focus = 'all' | 'digestive' | 'joint' | 'skin'
export function symptomLines(entries: DailyEntry[], ids: Profile[], focus: Focus = 'all') {
  const en = getLanguage() === 'en',
    lines: string[] = []
  const day = (n: number) => n + (en ? ' d' : ' j')
  if (ids.length)
    lines.push((en ? 'Tracking: ' : 'Suivi : ') + ids.map((k) => profileLabel(k, en)).join(', '))
  const groups = { digestive: [] as string[], joint: [] as string[], skin: [] as string[] }
  for (const [group, key, fr, eng] of fields) {
    const n = entries.filter((e) => e.details?.signs?.includes(key)).length
    if (n) groups[group === 'crohn' ? 'digestive' : group].push((en ? eng : fr) + ' · ' + day(n))
  }
  const values = entries.flatMap((e) => (e.details?.minutes == null ? [] : [e.details.minutes]))
  if (values.length)
    groups.joint.push(
      (en ? 'Morning stiffness, mean' : 'Dérouillage matinal moyen') +
        ' · ' +
        Math.round(values.reduce((a, b) => a + b, 0) / values.length) +
        ' min (' +
        day(values.length) +
        ')',
    )
  for (const [key, fr, eng] of areas) {
    const scores = entries.flatMap((e) => (e.details?.pain?.[key] ? [e.details.pain[key]] : []))
    if (scores.length)
      groups[key === 'abdomen' ? 'digestive' : 'joint'].push(
        (en ? eng : fr) + ' · ' + day(scores.length) + ' · max ' + Math.max(...scores) + '/5',
      )
  }
  if (focus !== 'all') lines.push(...groups[focus])
  for (const [k, items] of Object.entries(groups)) if (k !== focus) lines.push(...items)
  return lines
}
