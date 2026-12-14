const SEEN_KEY = 'mici_today_events_seen'
/** Événement envoyé quand la fenêtre est fermée (les autres bulles peuvent alors s'afficher). */
export const TODAY_SEEN_EVENT = 'mici-today-events-seen'

/** La fenêtre « Aujourd'hui » a-t-elle déjà été fermée ce jour ? */
export function wasSeenToday(today: string): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === today
  } catch {
    return false
  }
}

export function markSeenToday(today: string): void {
  try {
    localStorage.setItem(SEEN_KEY, today)
  } catch {
    // Stockage indisponible : la bulle réapparaîtra à la prochaine ouverture
  }
  window.dispatchEvent(new Event(TODAY_SEEN_EVENT))
}
