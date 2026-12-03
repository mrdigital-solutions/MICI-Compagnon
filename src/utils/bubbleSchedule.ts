/**
 * Planification des bulles « votre avis » et « soutenir » : une seule bulle à la fois,
 * jamais deux le même jour, et chacune se fait rare si la personne n'est pas intéressée.
 *
 * Tout est mémorisé dans le navigateur (localStorage), hors de la base de données :
 * aucune migration, et restaurer une sauvegarde ne relance pas les bulles.
 */

export type BubbleKind = 'feedback' | 'donation'
/** `open` : à l'ouverture de l'appli. `moment` : juste après une action utile. */
export type BubbleTrigger = 'open' | 'moment'
export type BubbleAnswer = 'accepted' | 'later' | 'never'

const DAY_MS = 24 * 60 * 60 * 1000

/** Nouvelle personne : on attend quelques jours d'usage avant de demander un avis. */
export const FEEDBACK_DELAY_NEW_USER_DAYS = 5
/** « Plus tard » : l'avis est redemandé une seule fois, deux semaines après. */
export const FEEDBACK_RETRY_DAYS = 14
/** Don proposé à l'ouverture seulement après trois semaines d'usage. */
export const DONATION_MIN_USE_DAYS = 21
/** Don proposé après une action utile (rapport exporté, injection notée) : un peu plus tôt. */
export const DONATION_MOMENT_MIN_USE_DAYS = 3
/** « Plus tard » : le don est reproposé une seule fois, deux mois après. */
export const DONATION_RETRY_DAYS = 60

/** Ancienne clé : la personne avait demandé de ne plus voir la bulle de soutien. */
const LEGACY_SUPPORT_HIDDEN_KEY = 'mici_support_bubble_hidden_v2'
const STORAGE_KEY = 'mici_bubbles_v1'

interface BubbleTrack {
  /** Plus jamais affichée */
  done: boolean
  shownCount: number
  /** Pas avant cette date (ms) */
  nextAt: number
}

export interface BubbleState {
  firstSeenAt: number
  feedback: BubbleTrack
  donation: BubbleTrack
  /** Jour (AAAA-MM-JJ) de la dernière bulle affichée */
  lastShownDay?: string
}

export function dayKey(timestamp: number): string {
  const d = new Date(timestamp)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

/**
 * Première fois que cette logique tourne. Une personne qui utilise déjà l'appli est
 * considérée comme installée depuis longtemps : l'avis lui est demandé tout de suite.
 */
export function createBubbleState(
  now: number,
  existingUser: boolean,
  donationAlreadyDismissed: boolean,
): BubbleState {
  return {
    firstSeenAt: existingUser ? now - DONATION_MIN_USE_DAYS * DAY_MS : now,
    feedback: {
      done: false,
      shownCount: 0,
      nextAt: existingUser ? now : now + FEEDBACK_DELAY_NEW_USER_DAYS * DAY_MS,
    },
    donation: { done: donationAlreadyDismissed, shownCount: 0, nextAt: 0 },
  }
}

/** Quelle bulle montrer maintenant (ou aucune). Une seule, et pas deux le même jour. */
export function pickBubble(
  state: BubbleState,
  now: number,
  trigger: BubbleTrigger,
): BubbleKind | null {
  if (state.lastShownDay === dayKey(now)) return null

  if (trigger === 'open' && !state.feedback.done && now >= state.feedback.nextAt) {
    return 'feedback'
  }

  const { donation } = state
  if (donation.done || now < donation.nextAt) return null
  // Le don vient toujours après l'avis : on ne demande pas d'argent avant d'avoir demandé l'avis
  if (state.feedback.shownCount < 1) return null

  const useDays = (now - state.firstSeenAt) / DAY_MS
  const minDays = trigger === 'moment' ? DONATION_MOMENT_MIN_USE_DAYS : DONATION_MIN_USE_DAYS
  return useDays >= minDays ? 'donation' : null
}

/** À appeler quand la bulle s'affiche : elle ne reviendra pas avant son délai de relance. */
export function markShown(state: BubbleState, kind: BubbleKind, now: number): BubbleState {
  const track = state[kind]
  const shownCount = track.shownCount + 1
  const retryDays = kind === 'feedback' ? FEEDBACK_RETRY_DAYS : DONATION_RETRY_DAYS
  return {
    ...state,
    lastShownDay: dayKey(now),
    [kind]: {
      // Deuxième affichage = la relance : ensuite, on ne redemande plus jamais
      done: track.done || shownCount >= 2,
      shownCount,
      nextAt: now + retryDays * DAY_MS,
    },
  }
}

/** Réponse de la personne. « Plus tard » ou fermer la bulle garde la relance prévue. */
export function markAnswer(state: BubbleState, kind: BubbleKind, answer: BubbleAnswer): BubbleState {
  if (answer === 'later') return state
  return { ...state, [kind]: { ...state[kind], done: true } }
}

// ---------------------------------------------------------------------------
// Stockage navigateur
// ---------------------------------------------------------------------------

function isTrack(value: unknown): value is BubbleTrack {
  const v = value as BubbleTrack | undefined
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.done === 'boolean' &&
    typeof v.shownCount === 'number' &&
    typeof v.nextAt === 'number'
  )
}

/** Retourne `undefined` si le stockage est indisponible : dans ce cas, aucune bulle. */
export function loadBubbleState(): BubbleState | undefined {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as BubbleState
    if (typeof parsed.firstSeenAt !== 'number' || !isTrack(parsed.feedback) || !isTrack(parsed.donation)) {
      return undefined
    }
    return parsed
  } catch {
    return undefined
  }
}

export function saveBubbleState(state: BubbleState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Stockage indisponible (navigation privée…) : pas de bulle plutôt que des bulles à répétition
  }
}

/** Crée l'état au premier lancement de cette version, sans toucher à un état existant. */
export function ensureBubbleState(existingUser: boolean, now = Date.now()): void {
  try {
    if (window.localStorage.getItem(STORAGE_KEY)) return
    const dismissed = window.localStorage.getItem(LEGACY_SUPPORT_HIDDEN_KEY) === '1'
    saveBubbleState(createBubbleState(now, existingUser, dismissed))
  } catch {
    // Stockage indisponible : aucune bulle
  }
}

// ---------------------------------------------------------------------------
// Moments utiles : rapport exporté, injection notée…
// ---------------------------------------------------------------------------

const usefulMomentListeners = new Set<() => void>()

/** À appeler après une action qui vient d'aider la personne (c'est là qu'un don est le mieux reçu). */
export function signalUsefulMoment(): void {
  usefulMomentListeners.forEach((cb) => cb())
}

export function subscribeUsefulMoment(cb: () => void): () => void {
  usefulMomentListeners.add(cb)
  return () => {
    usefulMomentListeners.delete(cb)
  }
}
