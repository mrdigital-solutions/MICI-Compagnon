/**
 * Fin de la version web sur Android : MICI Compagnon continue dans l'appli Google Play
 * (les données du site et de l'appli sont séparées, il faut les transférer).
 *
 * - Android : une bulle par jour jusqu'à la date de fin, puis un écran qui ne laisse que
 *   la sauvegarde et le lien Google Play. Les données ne sont ni effacées ni enfermées.
 * - iPhone, iPad, ordinateur : rien ne change, un seul message pour le dire.
 *
 * Mémorisé dans le navigateur (localStorage), hors de la base de données.
 */

const STORAGE_KEY = 'mici_play_migration_v1'
const CONTINUES_KEY = 'mici_web_continues_v1'

/** Dernier jour d'utilisation de la version web sur Android, inclus (heure du téléphone). */
export const WEB_LAST_DAY = '2026-12-22'

/** Premier instant où la version web est arrêtée sur Android. */
const WEB_END = new Date(2026, 11, 23).getTime()

export type WebDevice = 'android' | 'apple' | 'computer'

export function detectWebDevice(userAgent: string, maxTouchPoints = 0): WebDevice {
  if (/android/i.test(userAgent)) return 'android'
  // L'iPad se présente comme un Mac, mais avec un écran tactile
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) {
    return 'apple'
  }
  return 'computer'
}

export function isWebEnded(device: WebDevice | null, now: number): boolean {
  return device === 'android' && now >= WEB_END
}

export type PlayMigrationAnswer = 'later' | 'done'

export interface PlayMigrationState {
  /** Pas avant cette date (ms) */
  nextAt: number
  /** La personne a indiqué avoir installé l'appli Play */
  done: boolean
}

export function shouldShowPlayMigration(state: PlayMigrationState | undefined, now: number): boolean {
  return !state || now >= state.nextAt
}

/** Affichage, « Plus tard » ou fermeture : un rappel par jour. */
export function markPlayMigrationShown(state: PlayMigrationState | undefined, now: number): PlayMigrationState {
  const d = new Date(now)
  const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  return { done: state?.done ?? false, nextAt: tomorrow }
}

export function markPlayMigrationAnswer(
  state: PlayMigrationState | undefined,
  answer: PlayMigrationAnswer,
  now: number,
): PlayMigrationState {
  // « C'est fait » : plus de rappel, seul l'écran de fin apparaîtra
  if (answer === 'done') return { done: true, nextAt: WEB_END }
  return markPlayMigrationShown(state, now)
}

export function loadPlayMigrationState(): PlayMigrationState | undefined {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as PlayMigrationState
    if (typeof parsed.nextAt !== 'number' || typeof parsed.done !== 'boolean') return undefined
    return parsed
  } catch {
    return undefined
  }
}

export function savePlayMigrationState(state: PlayMigrationState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Stockage indisponible : la bulle reviendra simplement à la prochaine ouverture
  }
}

/** Message « rien ne change pour vous » (iPhone, ordinateur) : déjà vu, ou inutile (nouvelle personne). */
export function wasWebContinuesSeen(): boolean {
  try {
    return window.localStorage.getItem(CONTINUES_KEY) === '1'
  } catch {
    // Stockage indisponible : pas de message plutôt qu'un message à chaque ouverture
    return true
  }
}

export function markWebContinuesSeen(): void {
  try {
    window.localStorage.setItem(CONTINUES_KEY, '1')
  } catch {
    // Stockage indisponible
  }
}
