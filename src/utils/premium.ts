/**
 * MICI Premium : achats Google Play dans l'appli Android, Stripe dans l'application web.
 *
 * Règle d'or : Premium n'enferme jamais les données. Tout ce qui a été saisi reste sur le
 * téléphone, inclus dans la sauvegarde, et redevient visible dès que Premium est actif.
 * Premium ouvre seulement des fonctions (import PDF, courbes, rapport PDF, historique complet,
 * déclencheurs alimentaires, examens et rendez-vous).
 *
 * Sur la version web, tout reste ouvert tant que le paiement Stripe n'est pas activé (webPremium.ts).
 */
import { useSyncExternalStore } from 'react'
import { addDays, getTodayKey } from './dateUtils'
import { getNative } from './native'
import { isPlayApp } from './platform'
import { getLanguage } from '../i18n'
import {
  checkWebPurchase,
  fetchWebOffers,
  needsWebCheck,
  openWebPortal,
  startWebCheckout,
  takeCheckoutReturn,
  webLicenseActive,
  webPremiumEnabled,
} from './webPremium'

/** Nombre de jours d'historique du journal visibles sans Premium. */
export const FREE_HISTORY_DAYS = 30

export type PremiumFeature =
  | 'labImport'
  | 'labCharts'
  | 'reportPdf'
  | 'history'
  | 'foodTriggers'
  | 'appointments'
  | 'notes'

export interface PremiumOffer {
  plan: 'monthly' | 'yearly' | 'lifetime' | string
  /** Prix formaté par Google Play (« 1,99 € ») */
  price: string
  priceMicros: number
  currency?: string
  /** Période ISO 8601 (« P1M », « P1Y » ; vide pour l'achat à vie) */
  period: string
  trialDays: number
}

export interface PurchaseResult {
  premium?: boolean
  pending?: boolean
  cancelled?: boolean
  error?: string
  test?: boolean
}

// ---------------------------------------------------------------------------
// Simulation dans le navigateur (développement uniquement, `npm run dev -- --mode android`)
// ---------------------------------------------------------------------------
const DEV_KEY = 'mici_premium_dev'

function devSimulation(): boolean {
  return import.meta.env.DEV && !getNative() && !webPremiumEnabled()
}

function readDevPremium(): boolean {
  try {
    return localStorage.getItem(DEV_KEY) === '1'
  } catch {
    return false
  }
}

function writeDevPremium(active: boolean): void {
  try {
    if (active) localStorage.setItem(DEV_KEY, '1')
    else localStorage.removeItem(DEV_KEY)
  } catch {
    // Stockage indisponible : la simulation vaut pour cette ouverture
  }
}

// ---------------------------------------------------------------------------
// État Premium partagé
// ---------------------------------------------------------------------------

/** Premium a-t-il un sens ici ? (appli Google Play, ou web quand le paiement Stripe est activé) */
export function premiumEnabled(): boolean {
  return isPlayApp() || webPremiumEnabled()
}

// ---------------------------------------------------------------------------
// Code examinateur : donné seulement à Google (formulaire « Accès à l'appli ») pour
// examiner les fonctions Premium sans payer. Seule son empreinte SHA-256 est dans l'appli.
// Le changer à chaque version s'il circule : nouveau code → nouvelle empreinte ici.
// ---------------------------------------------------------------------------
const REVIEW_CODE_SHA256 = 'd7a4e3e17dc450be5067f5b6d588bb98a0f58f468210acd9c040b87a51a8facd'
const REVIEW_KEY = 'mici_review_until'
const REVIEW_DAYS = 30

function reviewActive(): boolean {
  try {
    return Number(localStorage.getItem(REVIEW_KEY) ?? 0) > Date.now()
  } catch {
    return false
  }
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Active Premium 30 jours sur cet appareil si le code examinateur est bon. */
export async function redeemReviewCode(input: string): Promise<boolean> {
  const code = input.trim().toUpperCase()
  if (!code || (await sha256Hex(code)) !== REVIEW_CODE_SHA256) return false
  try {
    localStorage.setItem(REVIEW_KEY, String(Date.now() + REVIEW_DAYS * 24 * 60 * 60 * 1000))
  } catch {
    return false
  }
  setActive(true)
  return true
}

function readPurchased(): boolean {
  const native = getNative()
  if (native?.premiumActive) {
    try {
      return Boolean(native.premiumActive())
    } catch {
      return false
    }
  }
  if (webPremiumEnabled()) return webLicenseActive()
  return devSimulation() ? readDevPremium() : false
}

// ---------------------------------------------------------------------------
// Essai de 10 jours : à la première ouverture avec Premium (appli Google Play ou web), tout est ouvert pendant
// 10 jours, sans carte bancaire ni abonnement caché. Ensuite, les fonctions Premium sont floutées
// (les données restent visibles). La date de début reste sur l'appareil, hors de la base de
// données : restaurer une sauvegarde ne relance pas l'essai.
// ---------------------------------------------------------------------------
export const TRIAL_DAYS = 10
const TRIAL_KEY = 'mici_trial_start'
const DAY_MS = 24 * 60 * 60 * 1000

/** Début de l'essai (ms), ou null s'il n'a pas démarré. */
export function trialStart(): number | null {
  try {
    const value = Number(localStorage.getItem(TRIAL_KEY))
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

/** Fin de l'essai (ms), ou null s'il n'a pas démarré. */
export function trialEnd(): number | null {
  const start = trialStart()
  return start === null ? null : start + TRIAL_DAYS * DAY_MS
}

function trialActive(now = Date.now()): boolean {
  const end = trialEnd()
  return end !== null && now < end
}

/** Démarre l'essai à la première ouverture avec Premium (une seule fois par installation). */
function startTrialIfNeeded(now = Date.now()): void {
  if (!premiumEnabled() || trialStart() !== null) return
  try {
    localStorage.setItem(TRIAL_KEY, String(now))
  } catch {
    // Stockage indisponible : pas d'essai plutôt qu'un essai qui ne finirait jamais
  }
}

/** Abonnement, achat à vie ou code examinateur : Premium au-delà de l'essai. */
function paidActive(): boolean {
  return readPurchased() || reviewActive()
}

/** Premium obtenu autrement que par l'essai (abonnement, achat à vie, code examinateur). */
export function hasPaidPremium(): boolean {
  return paidActive()
}

/** Jours d'essai restants (0 si l'essai est fini, absent, ou si Premium est déjà payé). */
export function trialDaysLeft(now = Date.now()): number {
  const end = trialEnd()
  if (end === null || now >= end || paidActive()) return 0
  return Math.max(1, Math.ceil((end - now) / DAY_MS))
}

startTrialIfNeeded()

function readActive(): boolean {
  return !premiumEnabled() || paidActive() || trialActive()
}

let active = readActive()
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((l) => l())
}

function setActive(purchased: boolean): void {
  const value = purchased || reviewActive() || trialActive() || !premiumEnabled()
  active = value
  // Toujours prévenir : un achat pendant l'essai ne change pas « actif », mais change le compteur
  emit()
}

// Fin de l'essai : Premium se verrouille sans attendre la prochaine ouverture
let trialTimer: number | undefined
function scheduleTrialExpiry(): void {
  window.clearTimeout(trialTimer)
  const end = trialEnd()
  if (end === null) return
  const wait = end - Date.now()
  if (wait > 0 && wait < 2 ** 31 - 1) {
    trialTimer = window.setTimeout(() => setActive(readPurchased()), wait + 500)
  }
}

if (typeof window !== 'undefined') {
  scheduleTrialExpiry()
  // Appli restée en arrière-plan : l'état est revérifié au retour
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    setActive(readPurchased())
    void syncWebPremium()
  })
}

if (typeof window !== 'undefined') {
  window.__miciPremiumChanged = (value) => setActive(Boolean(value))
}

/** Application web : paiement qui vient d'être fait, renouvellement ou résiliation. */
async function syncWebPremium(): Promise<void> {
  if (!needsWebCheck()) return
  try {
    await checkWebPurchase()
    setActive(readPurchased())
  } catch {
    // Hors connexion : on garde l'état connu, nouvel essai à la prochaine ouverture
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Premium actif (ou fonctions ouvertes parce qu'on est sur le web). */
export function isPremium(): boolean {
  return active
}

export function usePremium(): boolean {
  return useSyncExternalStore(subscribe, isPremium, isPremium)
}

/** Jours d'essai gratuit restants (0 : pas d'essai en cours). */
export function useTrialDaysLeft(): number {
  return useSyncExternalStore(
    subscribe,
    () => trialDaysLeft(),
    () => 0,
  )
}

/** Une date du journal est-elle visible sans Premium ? */
export function isWithinFreeHistory(dateKey: string, today: string = getTodayKey()): boolean {
  return dateKey >= addDays(today, -(FREE_HISTORY_DAYS - 1))
}

// ---------------------------------------------------------------------------
// Fenêtre Premium (ouverte depuis n'importe quel écran)
// ---------------------------------------------------------------------------
let paywall: PremiumFeature | 'settings' | null = null
const paywallListeners = new Set<() => void>()

export function openPaywall(feature: PremiumFeature | 'settings'): void {
  paywall = feature
  paywallListeners.forEach((l) => l())
}

export function closePaywall(): void {
  paywall = null
  paywallListeners.forEach((l) => l())
}

export function usePaywall(): PremiumFeature | 'settings' | null {
  return useSyncExternalStore(
    (l) => {
      paywallListeners.add(l)
      return () => paywallListeners.delete(l)
    },
    () => paywall,
    () => paywall,
  )
}

// ---------------------------------------------------------------------------
// Dialogue avec Google Play (via Android)
// ---------------------------------------------------------------------------
let nextReq = 1
const pending = new Map<string, (result: unknown) => void>()

if (typeof window !== 'undefined') {
  window.__miciBillingResult = (reqId, result) => {
    const resolve = pending.get(reqId)
    pending.delete(reqId)
    resolve?.(result)
  }
}

function request(action: 'products' | 'buy' | 'refresh', arg = ''): Promise<unknown> {
  const native = getNative()
  if (!native?.billing) return Promise.reject(new Error('unavailable'))
  const reqId = String(nextReq++)
  return new Promise((resolve) => {
    pending.set(reqId, resolve)
    native.billing!(action, arg, reqId)
  })
}

const PLAN_ORDER = ['yearly', 'monthly', 'lifetime']

/** Les offres sont triées : annuel, mensuel, puis achat à vie. */
export function sortOffers(offers: PremiumOffer[]): PremiumOffer[] {
  const rank = (p: string) => {
    const i = PLAN_ORDER.indexOf(p)
    return i === -1 ? PLAN_ORDER.length : i
  }
  return [...offers].sort((a, b) => rank(a.plan) - rank(b.plan))
}

/** Économie de l'abonnement annuel par rapport à 12 mois (en %), ou 0. */
export function yearlySavingPercent(offers: PremiumOffer[]): number {
  const monthly = offers.find((o) => o.plan === 'monthly')
  const yearly = offers.find((o) => o.plan === 'yearly')
  if (!monthly || !yearly || monthly.priceMicros <= 0) return 0
  const saving = 1 - yearly.priceMicros / (monthly.priceMicros * 12)
  return saving > 0.05 ? Math.round(saving * 100) : 0
}

export async function fetchOffers(): Promise<PremiumOffer[]> {
  if (webPremiumEnabled()) {
    const offers = await fetchWebOffers()
    return sortOffers(
      offers.map(({ offre, centimes, devise }) => ({
        plan: offre,
        price: new Intl.NumberFormat(getLanguage(), { style: 'currency', currency: devise }).format(centimes / 100),
        priceMicros: centimes * 10_000,
        currency: devise,
        period: offre === 'monthly' ? 'P1M' : offre === 'yearly' ? 'P1Y' : '',
        trialDays: 0,
      })),
    )
  }
  if (devSimulation()) {
    return [
      { plan: 'monthly', price: '1,99 € (test)', priceMicros: 1_990_000, period: 'P1M', trialDays: 0 },
      { plan: 'yearly', price: '14,99 € (test)', priceMicros: 14_990_000, period: 'P1Y', trialDays: 0 },
      { plan: 'lifetime', price: '29,99 € (test)', priceMicros: 29_990_000, period: '', trialDays: 0 },
    ]
  }
  const result = await request('products')
  return Array.isArray(result) ? sortOffers(result as PremiumOffer[]) : []
}

export async function buyPremium(plan: string): Promise<PurchaseResult> {
  if (webPremiumEnabled()) {
    await startWebCheckout(plan, getLanguage())
    // La page Stripe remplace l'appli ; si la personne revient en arrière, rien n'est en cours
    return { cancelled: true }
  }
  if (devSimulation()) {
    writeDevPremium(true)
    setActive(true)
    return { premium: true, test: true }
  }
  const result = ((await request('buy', plan)) ?? {}) as PurchaseResult
  if (result.premium) setActive(true)
  return result
}

/** Relit les achats (bouton « Restaurer mes achats »). */
export async function refreshPremium(): Promise<boolean> {
  if (webPremiumEnabled()) {
    await checkWebPurchase()
    setActive(readPurchased())
    return webLicenseActive()
  }
  if (devSimulation()) {
    setActive(readDevPremium())
    return active
  }
  const result = (await request('refresh')) as PurchaseResult | undefined
  setActive(Boolean(result?.premium))
  return active
}

export async function manageSubscription(): Promise<void> {
  if (webPremiumEnabled()) return openWebPortal()
  if (devSimulation()) {
    writeDevPremium(false)
    setActive(false)
    return
  }
  getNative()?.manageSubscription?.()
}

// ---------------------------------------------------------------------------
// Démarrage de l'application web : retour de la page Stripe, ou vérification du jour
// ---------------------------------------------------------------------------
if (typeof window !== 'undefined' && webPremiumEnabled()) {
  // La fenêtre Premium montre le résultat (actif, ou en attente de confirmation)
  if (takeCheckoutReturn() === 'merci') openPaywall('settings')
  void syncWebPremium()
}
