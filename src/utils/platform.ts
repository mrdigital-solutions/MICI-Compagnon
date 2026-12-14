import { DONATION_URL } from '../config/support'
import { isNativeApp } from './native'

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

/** Fiche Google Play de l'appli (bulle d'invitation affichée sur le site web). */
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.mrdigitalsolutions.micicompagnon'

/**
 * Bulle Google Play : sur le site web, pour tout le monde sauf iPhone / iPad
 * (pas d'appli iPhone : ces personnes continuent sur le site).
 */
export function playMigrationAllowed(): boolean {
  return Boolean(PLAY_STORE_URL) && !isPlayApp() && !isAppleMobile()
}

/** iPhone / iPad (Safari) : pas de Google Play. */
export function isAppleMobile(): boolean {
  return typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
}
