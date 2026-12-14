/**
 * Bulle « MICI Compagnon est sur Google Play » : sur le site web, invite tout le monde à sauvegarder leurs données, installer l'appli Play puis y restaurer la sauvegarde
 * (les données du site et de l'appli sont séparées). Le site reste utilisable : la bulle
 * revient à chaque ouverture au lieu de bloquer.
 *
 * Mémorisé dans le navigateur (localStorage), hors de la base de données.
 */

const DAY_MS = 24 * 60 * 60 * 1000
const STORAGE_KEY = 'mici_play_migration_v1'

/** « C'est fait » : simple rappel bien plus tard, au cas où le site serait encore utilisé. */
export const PLAY_MIGRATION_DONE_DAYS = 30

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

/** Affichage : rien ne change, la bulle revient à la prochaine ouverture. */
export function markPlayMigrationShown(state: PlayMigrationState | undefined, now: number): PlayMigrationState {
  return state ?? { done: false, nextAt: now }
}

export function markPlayMigrationAnswer(
  state: PlayMigrationState | undefined,
  answer: PlayMigrationAnswer,
  now: number,
): PlayMigrationState {
  if (answer === 'done') return { done: true, nextAt: now + PLAY_MIGRATION_DONE_DAYS * DAY_MS }
  // « Plus tard » ou fermeture : de retour à la prochaine ouverture
  return { done: state?.done ?? false, nextAt: now }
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
