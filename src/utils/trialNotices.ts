/**
 * Messages de l'essai gratuit de 10 jours (appli Google Play), chacun affiché une seule fois :
 * - welcome : à la première ouverture, tout est ouvert pendant 10 jours ;
 * - ending : 2 jours avant la fin, un rappel discret ;
 * - ended : après la fin, les fonctions Premium sont floutées (les données restent visibles).
 */
import { TRIAL_DAYS, hasPaidPremium, trialDaysLeft, trialEnd, trialStart } from './premium'

export type TrialNotice = 'welcome' | 'ending' | 'ended'

/** Rappel affiché quand il reste ce nombre de jours (ou moins). */
export const TRIAL_ENDING_DAYS = 2

export type TrialNoticesSeen = Partial<Record<TrialNotice, boolean>>

const STORAGE_KEY = 'mici_trial_notices'

/** Quel message afficher maintenant (ou aucun) ? Pur : tout passe en paramètres. */
export function pickTrialNotice(params: {
  started: boolean
  /** Essai terminé (et Premium non payé) */
  ended: boolean
  /** Jours restants (0 si pas d'essai en cours) */
  daysLeft: number
  seen: TrialNoticesSeen
}): TrialNotice | null {
  const { started, ended, daysLeft, seen } = params
  if (!started) return null
  if (ended) return seen.ended ? null : 'ended'
  if (daysLeft <= 0) return null // Premium payé : plus rien à annoncer
  if (!seen.welcome) return 'welcome'
  if (daysLeft <= TRIAL_ENDING_DAYS && !seen.ending) return 'ending'
  return null
}

function readSeen(): TrialNoticesSeen {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as TrialNoticesSeen
    return typeof parsed === 'object' && parsed !== null ? parsed : {}
  } catch {
    return {}
  }
}

/** Retient qu'un message a été montré (et ceux qui le précèdent n'ont plus de sens). */
export function markTrialNoticeSeen(notice: TrialNotice): void {
  const seen = readSeen()
  seen[notice] = true
  if (notice === 'ending' || notice === 'ended') seen.welcome = true
  if (notice === 'ended') seen.ending = true
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seen))
  } catch {
    // Stockage indisponible : le message pourra revenir à la prochaine ouverture
  }
}

/** Message à afficher maintenant d'après l'état réel de l'essai sur cet appareil. */
export function currentTrialNotice(now = Date.now()): TrialNotice | null {
  const start = trialStart()
  const end = trialEnd()
  const daysLeft = trialDaysLeft(now)
  // Premium payé : plus de message (ni « fin », ni « terminé »)
  const ended = start !== null && end !== null && now >= end && !hasPaidPremium()
  return pickTrialNotice({ started: start !== null, ended, daysLeft, seen: readSeen() })
}

export { TRIAL_DAYS }
