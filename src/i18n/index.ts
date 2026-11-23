import { useSyncExternalStore } from 'react'
import { en } from './en'
import { fr, type Dictionary, type TranslationKey } from './fr'

export type { TranslationKey } from './fr'

export type Language = 'fr' | 'en'

export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'fr', name: 'Français' },
  { id: 'en', name: 'English' },
]

const DICTIONARIES: Record<Language, Dictionary> = { fr, en }

/** Clé de base d'un texte au singulier / pluriel (`calendar.pens` pour `calendar.pens_one`). */
export type PluralKey = TranslationKey extends infer K
  ? K extends `${infer Base}_one`
    ? Base
    : never
  : never

export type TranslationVars = Record<string, string | number>

// ---------------------------------------------------------------------------
// Langue courante : mémorisée dans le navigateur, hors de la base de données
// (aucune migration, et restaurer une sauvegarde ne change pas la langue de l'appareil).
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'mici_language'

function isLanguage(value: unknown): value is Language {
  return value === 'fr' || value === 'en'
}

function readStoredLanguage(): Language | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isLanguage(value) ? value : undefined
  } catch {
    return undefined
  }
}

function writeStoredLanguage(language: Language | undefined): void {
  if (typeof window === 'undefined') return
  try {
    if (language) window.localStorage.setItem(STORAGE_KEY, language)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut pour cette ouverture
  }
}

/** Langue choisie ou mémorisée ; indéfinie tant que rien n'est décidé. */
let chosen = readStoredLanguage()
let current: Language = chosen ?? 'fr'
const listeners = new Set<() => void>()

function applyToDocument(): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = current
  document.title = translate(current, 'app.title')
}

function apply(language: Language): void {
  const changed = current !== language
  current = language
  applyToDocument()
  if (changed) listeners.forEach((l) => l())
}

export function getLanguage(): Language {
  return current
}

/** Change la langue de l'application et mémorise le choix. */
export function setLanguage(language: Language): void {
  chosen = language
  writeStoredLanguage(language)
  apply(language)
}

/** Oublie le choix (remise à zéro de l'application, suivie d'un rechargement). */
export function clearLanguage(): void {
  chosen = undefined
  writeStoredLanguage(undefined)
}

/** Première langue de l'appareil prise en charge ; anglais si aucune ne l'est. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const primary = tag.toLowerCase().split(/[-_]/)[0]
    if (isLanguage(primary)) return primary
  }
  return preferred.length > 0 ? 'en' : 'fr'
}

/**
 * Langue à utiliser à l'ouverture :
 * - choix déjà fait : on le garde ;
 * - utilisateur existant (première configuration terminée) : français, sans détection ;
 * - nouvel utilisateur : langue du téléphone.
 */
export function resolveLanguage(params: {
  stored?: Language
  onboardingCompleted: boolean
  preferred: readonly string[]
}): Language {
  if (params.stored) return params.stored
  if (params.onboardingCompleted) return 'fr'
  return detectLanguage(params.preferred)
}

function getDeviceLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return []
  if (navigator.languages?.length) return navigator.languages
  return navigator.language ? [navigator.language] : []
}

/** À appeler dès que les paramètres sont lus. Sans effet si la langue est déjà choisie. */
export function initLanguage(onboardingCompleted: boolean): void {
  if (chosen) return
  // Mémorisé aussitôt : une fois la configuration terminée, l'utilisateur serait sinon
  // considéré comme « existant » et repasserait en français.
  setLanguage(resolveLanguage({ onboardingCompleted, preferred: getDeviceLanguages() }))
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  applyToDocument()
  // Langue changée dans un autre onglet
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && isLanguage(e.newValue)) {
      chosen = e.newValue
      apply(e.newValue)
    }
  })
}

// ---------------------------------------------------------------------------
// Traduction
// ---------------------------------------------------------------------------

function translate(language: Language, key: TranslationKey, vars?: TranslationVars): string {
  const text = DICTIONARIES[language][key]
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

/** Texte traduit dans la langue courante (ou dans `language` si elle est précisée). */
export function t(key: TranslationKey, vars?: TranslationVars, language?: Language): string {
  return translate(language ?? current, key, vars)
}

/** Texte au singulier ou au pluriel selon `count`, disponible dans le texte via `{count}`. */
export function tn(key: PluralKey, count: number, vars?: TranslationVars): string {
  const form = new Intl.PluralRules(current).select(count) === 'one' ? 'one' : 'other'
  return translate(current, `${key}_${form}`, { count, ...vars })
}

/** Abonne le composant à la langue : il se réaffiche quand elle change. */
export function useI18n() {
  const language = useSyncExternalStore(subscribe, getLanguage, getLanguage)
  return { language, t, tn }
}

// ---------------------------------------------------------------------------
// Dates et nombres
// ---------------------------------------------------------------------------

/**
 * Locale Intl d'une langue. En anglais, on respecte la variante du téléphone (en-US,
 * en-CA…), car l'ordre jour / mois change d'un pays à l'autre ; en-GB à défaut.
 */
export function getLocale(
  language: Language = current,
  preferred: readonly string[] = getDeviceLanguages(),
): string {
  if (language === 'fr') return 'fr-FR'
  return preferred.find((tag) => /^en-[A-Z]{2}$/i.test(tag)) ?? 'en-GB'
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(getLocale(), options).format(value)
}
