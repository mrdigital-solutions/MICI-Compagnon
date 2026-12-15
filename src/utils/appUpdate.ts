import { useSyncExternalStore } from 'react'
import { getNative } from './native'

/**
 * Mise à jour de l'appli Google Play (voir android/…/AppUpdate.kt). Sur le web, il n'y a rien à
 * proposer : le site se met à jour tout seul.
 */
export type UpdateStatus = 'none' | 'available' | 'downloading' | 'ready' | 'failed'

export interface UpdateState {
  status: UpdateStatus
  /** Avancement du téléchargement, de 0 à 100 */
  percent: number
}

const STATUSES: readonly string[] = ['none', 'available', 'downloading', 'ready', 'failed']
const SNOOZE_KEY = 'mici_update_snoozed_day'
/** Appli laissée ouverte : Google Play est interrogé de nouveau toutes les heures */
const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * La bulle s'affiche-t-elle ? Pur : tout passe en paramètres.
 * La proposition revient au plus une fois par jour ; la suite (téléchargement, redémarrage)
 * suit toujours l'action de la personne, sauf si elle ferme la bulle à cette étape.
 */
export function shouldShowUpdate(params: {
  status: UpdateStatus
  snoozedDay: string | null
  today: string
  /** Étape fermée pendant cette ouverture de l'appli */
  closedStatus: UpdateStatus | null
}): boolean {
  const { status, snoozedDay, today, closedStatus } = params
  if (status === 'none' || status === closedStatus) return false
  return status !== 'available' || snoozedDay !== today
}

export function readSnoozedDay(): string | null {
  try {
    return localStorage.getItem(SNOOZE_KEY)
  } catch {
    return null
  }
}

/** « Plus tard », ou proposition déjà suivie aujourd'hui. */
export function snoozeUpdate(today: string): void {
  try {
    localStorage.setItem(SNOOZE_KEY, today)
  } catch {
    // Stockage indisponible : la bulle reviendra à la prochaine ouverture
  }
}

function toState(status: string | undefined, percent = 0): UpdateState {
  const known = status !== undefined && STATUSES.includes(status)
  return { status: known ? (status as UpdateStatus) : 'none', percent }
}

let current: UpdateState = toState(undefined)
const listeners = new Set<() => void>()

function set(next: UpdateState): void {
  current = next
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.__miciUpdateChanged = (status, percent) => set(toState(status, percent))
  const native = getNative()
  if (native?.updateState) {
    // La réponse de Google Play a pu arriver avant le chargement de la page
    current = toState(native.updateState())
    window.setInterval(() => native.checkUpdate?.(), CHECK_INTERVAL_MS)
  }
}

export function useAppUpdate(): UpdateState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => current,
  )
}

export function startUpdate(): void {
  getNative()?.startUpdate?.()
}

export function installUpdate(): void {
  getNative()?.installUpdate?.()
}
