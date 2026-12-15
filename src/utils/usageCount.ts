import { isPlayApp } from './platform'

/**
 * Compteur anonyme de téléchargements et d'utilisation, SANS AUCUN IDENTIFIANT.
 *
 * Une fois par jour au plus, l'appli envoie seulement des « +1 » d'une liste fermée :
 *  - open_<lieu>   : l'appli a été ouverte aujourd'hui (lieu = web, pwa ou play) ;
 *  - new_<lieu>    : toute première ouverture sur cet appareil ;
 *  - install_pwa   : première ouverture de l'appli web installée (écran d'accueil).
 * Aucune donnée de santé, aucun identifiant, aucun cookie : le service ne garde que des totaux par jour.
 * Hors connexion, rien n'est envoyé et l'appli réessaie à la prochaine ouverture.
 */
const ENDPOINT = 'https://mici-stats.mrdigitalsolutions.workers.dev/ping'
const DAY_KEY = 'mici-count-day'
const SEEN_KEY = 'mici-count-seen'
const APP_KEY = 'mici-count-app'
/** Même clé que dans premium.ts */
const TRIAL_KEY = 'mici_trial_start'

type Place = 'web' | 'pwa' | 'play'

function place(): Place {
  if (isPlayApp()) return 'play'
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone ? 'pwa' : 'web'
}

/** À appeler au démarrage, avant que l'appli n'écrive quoi que ce soit dans le stockage local. */
export function countOpening(): void {
  try {
    if (import.meta.env.DEV) return
    const ls = window.localStorage
    const today = new Date().toISOString().slice(0, 10)
    if (ls.getItem(DAY_KEY) === today) return
    const where = place()
    // Utilisateur d'avant le compteur : il a déjà des données mais aucun repère → pas compté comme nouveau
    // (le début de l'essai gratuit, écrit dès le chargement de l'appli, ne compte pas comme des données)
    const ownKeys = ls.getItem(TRIAL_KEY) ? 1 : 0
    const legacy = !ls.getItem(SEEN_KEY) && ls.length > ownKeys
    const kinds: string[] = [`open_${where}`]
    if (!ls.getItem(SEEN_KEY) && !legacy) kinds.push(`new_${where}`)
    const firstApp = where === 'pwa' && !ls.getItem(APP_KEY) && !legacy
    if (firstApp) kinds.push('install_pwa')
    const markLegacy = () => {
      ls.setItem(SEEN_KEY, '1')
      if (where !== 'web') ls.setItem(APP_KEY, '1')
    }
    fetch(ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ k: kinds }),
    })
      .then(() => {
        ls.setItem(DAY_KEY, today)
        markLegacy()
      })
      .catch(() => {
        /* hors connexion : on réessaiera */
      })
  } catch {
    /* le compteur ne doit jamais gêner l'appli */
  }
}
