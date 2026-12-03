/**
 * Compteurs anonymes GoatCounter (aucune donnée personnelle) pour savoir si les boutons
 * d'avis et de soutien servent. Sans effet si GoatCounter est bloqué ou absent.
 */
export function trackEvent(name: string, title: string): void {
  try {
    window.goatcounter?.count({ path: `/${name}`, title, event: true })
  } catch {
    // Un bloqueur de pub ne doit jamais gêner l'application
  }
}
