/**
 * iPhone et iPad : pas d'appli sur l'App Store, l'application web s'installe sur l'écran d'accueil.
 * Utilisée seulement dans Safari, elle risque de perdre ses données : Safari peut effacer ce
 * qu'un site a enregistré s'il n'est pas ouvert pendant plusieurs jours.
 *
 * L'icône de l'écran d'accueil a son propre stockage : il faut sauvegarder dans Safari, puis
 * importer. Safari ne dit pas si l'icône existe déjà, d'où la réponse « C'est fait ».
 */

const STORAGE_KEY = 'mici_ios_home_v1'
const DAY_MS = 24 * 60 * 60 * 1000

/** « Plus tard » ou fermeture */
export const IOS_HOME_LATER_DAYS = 7
/** « C'est fait » mais toujours ouvert dans Safari : rappel que les données sont dans l'icône */
export const IOS_HOME_DONE_DAYS = 30

export type IosHomeAnswer = 'later' | 'done'

/** Date (ms) du prochain affichage. */
export function nextIosHomeAt(answer: IosHomeAnswer, now: number): number {
  return now + (answer === 'done' ? IOS_HOME_DONE_DAYS : IOS_HOME_LATER_DAYS) * DAY_MS
}

export function isIosHomeDue(now: number): boolean {
  try {
    const nextAt = Number(window.localStorage.getItem(STORAGE_KEY))
    return !Number.isFinite(nextAt) || now >= nextAt
  } catch {
    // Stockage indisponible : pas de bulle plutôt qu'une bulle à chaque ouverture
    return false
  }
}

export function snoozeIosHome(answer: IosHomeAnswer, now: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(nextIosHomeAt(answer, now)))
  } catch {
    // Stockage indisponible
  }
}
