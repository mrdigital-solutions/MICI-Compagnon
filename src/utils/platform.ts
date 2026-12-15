import { DONATION_URL } from '../config/support'
import { isNativeApp } from './native'
import { detectWebDevice, type WebDevice } from './playMigration'

/**
 * Vrai dans la version Google Play : l'interface est embarquée dans l'APK
 * (compilation `vite build --mode android`) et dialogue avec Android via `window.MiciNative`.
 */
export function isPlayApp(): boolean {
  return import.meta.env.MODE === 'android' || isNativeApp()
}

/**
 * Les dons Ko-fi (avec accès offert à la future version) sont un paiement hors Google Play :
 * interdits dans l'appli Play, ils restent proposés sur la version web.
 */
export function donationsAllowed(): boolean {
  return Boolean(DONATION_URL) && !isPlayApp()
}

/** Politique de confidentialité publique (exigée par Google Play), hébergée sur le site de MR Digital Solutions. */
export const PRIVACY_URL = 'https://mrdigital-solutions.github.io/confidentialite/mici-compagnon.html'

/** Fiche Google Play de l'appli (invitations affichées sur le site web). */
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.mrdigitalsolutions.micicompagnon'

/** Appareil qui utilise la version web ; `null` dans l'appli Google Play. */
export function webDevice(): WebDevice | null {
  if (isPlayApp() || typeof navigator === 'undefined') return null
  return detectWebDevice(navigator.userAgent, navigator.maxTouchPoints)
}
