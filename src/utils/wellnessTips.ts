import { formatNumber, t, type TranslationKey } from '../i18n'
import type { AppSettings, DailyEntry, InjectionRecord } from '../types'
import { addDays, diffDays } from './dateUtils'
import { routeOf } from './care'
import { VACCINE_PRESETS, getVaccineStatus } from './vaccines'

/** Illustration : une photo de /public/tips, ou une icône quand aucune photo ne correspond. */
export type TipVisual =
  | { kind: 'image'; src: string }
  | {
      kind: 'icon'
      icon:
        | 'walk'
        | 'sun'
        | 'smoke'
        | 'heart'
        | 'shield'
        | 'pill'
        | 'bone'
        | 'briefcase'
        | 'users'
        | 'baby'
        | 'alert'
        | 'blood'
        | 'scale'
        | 'calendar'
    }

export type TipTone = 'teal' | 'sky' | 'amber' | 'indigo' | 'emerald' | 'violet' | 'rose' | 'orange'

export interface WellnessTip {
  id: string
  category: string
  text: string
  visual: TipVisual
  tone: TipTone
  /** Conseil choisi d'après les données de la personne */
  personal?: boolean
}

const img = (name: string): TipVisual => ({ kind: 'image', src: `./tips/${name}.jpg` })
const icon = (name: Extract<TipVisual, { kind: 'icon' }>['icon']): TipVisual => ({
  kind: 'icon',
  icon: name,
})

/** Textes : `tip.<id>.category` et `tip.<id>.text` dans les dictionnaires. */
export const GENERAL_TIPS: Omit<WellnessTip, 'category' | 'text'>[] = [
  { id: 'stylo-frigo', visual: img('biotherapie'), tone: 'teal' },
  { id: 'rotation-sites', visual: img('biotherapie'), tone: 'teal' },
  { id: 'stylo-hors-frigo', visual: img('voyage'), tone: 'teal' },
  { id: 'hydratation-gorgees', visual: img('hydratation'), tone: 'sky' },
  { id: 'boissons-ballonnements', visual: img('hydratation'), tone: 'sky' },
  { id: 'repas-fractionnes', visual: img('alimentation'), tone: 'amber' },
  { id: 'alimentation-douce', visual: img('alimentation'), tone: 'amber' },
  { id: 'remission-reintroduire', visual: img('alimentation'), tone: 'emerald' },
  { id: 'respiration', visual: img('stress'), tone: 'indigo' },
  { id: 'sommeil-regulier', visual: img('sommeil'), tone: 'violet' },
  { id: 'fievre-injection', visual: icon('alert'), tone: 'rose' },
  { id: 'signes-poussee', visual: icon('alert'), tone: 'rose' },
  { id: 'anti-inflammatoires', visual: icon('pill'), tone: 'orange' },
  { id: 'corticoides', visual: icon('pill'), tone: 'orange' },
  { id: 'voyage-isotherme', visual: img('voyage'), tone: 'teal' },
  { id: 'voyage-vaccins', visual: img('voyage'), tone: 'teal' },
  { id: 'soleil-peau', visual: icon('sun'), tone: 'orange' },
  { id: 'mouvement-doux', visual: icon('walk'), tone: 'emerald' },
  { id: 'vaccins-vivants', visual: icon('shield'), tone: 'rose' },
  { id: 'fer-b12', visual: icon('blood'), tone: 'violet' },
  { id: 'os-calcium', visual: icon('bone'), tone: 'amber' },
  { id: 'tabac', visual: icon('smoke'), tone: 'amber' },
  { id: 'ald', visual: icon('briefcase'), tone: 'indigo' },
  { id: 'travail', visual: icon('briefcase'), tone: 'indigo' },
  { id: 'association', visual: icon('users'), tone: 'emerald' },
  { id: 'grossesse', visual: icon('baby'), tone: 'violet' },
  { id: 'journal-declencheurs', visual: img('stress'), tone: 'indigo' },
  { id: 'moral', visual: icon('heart'), tone: 'teal' },
]

export interface TipContext {
  today: string
  settings?: AppSettings
  injections?: InjectionRecord[]
  dailyEntries?: DailyEntry[]
}

/**
 * Conseils choisis selon la situation (injection proche, symptômes récents, vaccins…).
 * Ils passent avant les conseils généraux. Ordre = priorité.
 */
export function getPersonalTips({
  today,
  settings,
  injections = [],
  dailyEntries = [],
}: TipContext): WellnessTip[] {
  const tips: WellnessTip[] = []
  if (!settings) return tips
  const oral = routeOf(settings) !== 'injection'
  const yesterday = addDays(today, -1)
  const recent = dailyEntries.filter((e) => e.date === today || e.date === yesterday)

  const nextInjection = injections
    .filter((i) => i.status === 'planned' && i.scheduledDate >= today)
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))[0]
  const daysToInjection = nextInjection ? diffDays(today, nextInjection.scheduledDate) : undefined

  // 1. Fièvre récente avec injection proche
  if (
    recent.some((e) => e.feverOrInfection) &&
    daysToInjection !== undefined &&
    daysToInjection <= 3 &&
    !oral
  ) {
    tips.push({
      id: 'p-fievre',
      category: t('tip.p-fievre.category'),
      text: t('tip.p-fievre.text'),
      visual: icon('alert'),
      tone: 'rose',
      personal: true,
    })
  }

  // 2. Signes de poussée notés
  if (recent.some((e) => e.bloodInStools || e.nocturnalStools)) {
    tips.push({
      id: 'p-poussee',
      category: t('tip.p-poussee.category'),
      text: t('tip.p-poussee.text'),
      visual: icon('alert'),
      tone: 'rose',
      personal: true,
    })
  }

  // 3. Injection aujourd'hui ou demain
  if (!oral && (daysToInjection === 0 || daysToInjection === 1)) {
    tips.push({
      id: 'p-stylo',
      category: t(daysToInjection === 0 ? 'tip.p-stylo.category.today' : 'tip.p-stylo.category.tomorrow'),
      text: t('tip.p-stylo.text'),
      visual: img('biotherapie'),
      tone: 'teal',
      personal: true,
    })
  }

  // 4. Selles liquides ou nombreuses
  if (recent.some((e) => e.stoolConsistency === 'liquide' || (e.stoolCount ?? 0) >= 5)) {
    tips.push({
      id: 'p-hydratation',
      category: t('tip.p-hydratation.category'),
      text: t('tip.p-hydratation.text'),
      visual: img('hydratation'),
      tone: 'sky',
      personal: true,
    })
  }

  // 5. Douleurs digestives marquées
  if (recent.some((e) => e.digestivePain >= 3)) {
    tips.push({
      id: 'p-alimentation',
      category: t('tip.p-alimentation.category'),
      text: t('tip.p-alimentation.text'),
      visual: img('alimentation'),
      tone: 'amber',
      personal: true,
    })
  }

  // 6. Moral difficile
  if (recent.some((e) => e.mood === 'anxieux' || e.mood === 'difficile')) {
    tips.push({
      id: 'p-moral',
      category: t('tip.p-moral.category'),
      text: t('tip.p-moral.text'),
      visual: img('stress'),
      tone: 'indigo',
      personal: true,
    })
  }

  // 7. Fatigue forte
  if (recent.some((e) => e.fatigue >= 4)) {
    tips.push({
      id: 'p-fatigue',
      category: t('tip.p-fatigue.category'),
      text: t('tip.p-fatigue.text'),
      visual: img('sommeil'),
      tone: 'violet',
      personal: true,
    })
  }

  // 8. Perte de poids sur 30 jours
  const weights = dailyEntries
    .filter((e) => typeof e.weightKg === 'number' && e.date >= addDays(today, -30) && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (weights.length >= 2) {
    const first = weights[0].weightKg!
    const last = weights[weights.length - 1].weightKg!
    if ((last - first) / first <= -0.05) {
      tips.push({
        id: 'p-poids',
        category: t('tip.p-poids.category'),
        text: t('tip.p-poids.text', {
          kg: formatNumber(Math.round((first - last) * 10) / 10),
        }),
        visual: icon('scale'),
        tone: 'rose',
        personal: true,
      })
    }
  }

  // 9. Stock de stylos bas
  if (!oral && settings.penStock !== undefined && settings.penStock <= 1) {
    tips.push({
      id: 'p-stock',
      category: t('tip.p-stock.category'),
      text: t(settings.penStock === 0 ? 'tip.p-stock.text.empty' : 'tip.p-stock.text.last'),
      visual: img('biotherapie'),
      tone: 'amber',
      personal: true,
    })
  }

  // 10. RDV gastro dans les 7 jours
  if (settings.nextDoctorAppointment) {
    const d = diffDays(today, settings.nextDoctorAppointment)
    if (d >= 0 && d <= 7) {
      tips.push({
        id: 'p-rdv',
        category: t('tip.p-rdv.category'),
        text: t(
          d === 0 ? 'tip.p-rdv.text.today' : d === 1 ? 'tip.p-rdv.text.tomorrow' : 'tip.p-rdv.text.days',
          { days: d },
        ),
        visual: icon('calendar'),
        tone: 'teal',
        personal: true,
      })
    }
  }

  // 11. Prise de sang dans les 2 jours
  if (settings.nextLabDate) {
    const d = diffDays(today, settings.nextLabDate)
    if (d >= 0 && d <= 2) {
      tips.push({
        id: 'p-prise-sang',
        category: t('tip.p-prise-sang.category'),
        text: t('tip.p-prise-sang.text'),
        visual: icon('blood'),
        tone: 'violet',
        personal: true,
      })
    }
  }

  // 12. Grippe de la saison non faite pendant la campagne
  const flu = VACCINE_PRESETS.find((p) => p.id === 'grippe')
  if (flu && getVaccineStatus(flu, settings.vaccinations ?? [], today).tone === 'todo') {
    tips.push({
      id: 'p-grippe',
      category: t('tip.p-grippe.category'),
      text: t('tip.p-grippe.text'),
      visual: icon('shield'),
      tone: 'emerald',
      personal: true,
    })
  }

  return tips
}

/** Ordre d'affichage : conseils personnels, puis conseils généraux à partir du « conseil du jour ». */
export function buildTipSequence(context: TipContext): WellnessTip[] {
  const personal = getPersonalTips(context)
  const dayNumber = Math.floor(Date.parse(`${context.today}T12:00:00Z`) / 86_400_000)
  const start = ((dayNumber % GENERAL_TIPS.length) + GENERAL_TIPS.length) % GENERAL_TIPS.length
  const general = [...GENERAL_TIPS.slice(start), ...GENERAL_TIPS.slice(0, start)].map((tip) => ({
    ...tip,
    category: t(`tip.${tip.id}.category` as TranslationKey),
    text: t(`tip.${tip.id}.text` as TranslationKey),
  }))
  return [...personal, ...general].filter(
    (tip) =>
      !context.settings ||
      routeOf(context.settings) === 'injection' ||
      !['stylo-frigo', 'rotation-sites', 'stylo-hors-frigo', 'voyage-isotherme', 'fievre-injection'].includes(
        tip.id,
      ),
  )
}

export const TIP_TONE_CLASSES: Record<TipTone, { badge: string; tile: string }> = {
  teal: {
    badge: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
    tile: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    tile: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  },
  amber: {
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    tile: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  },
  indigo: {
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
    tile: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  },
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    tile: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  },
  violet: {
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
    tile: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
  },
  rose: {
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    tile: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  },
  orange: {
    badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
    tile: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  },
}
