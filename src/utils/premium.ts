/**
 * MICI Premium (version Google Play uniquement).
 *
 * Règle d'or : Premium n'enferme jamais les données. Tout ce qui a été saisi reste sur le
 * téléphone, inclus dans la sauvegarde, et redevient visible dès que Premium est actif.
 * Premium ouvre seulement des fonctions (import PDF, courbes, rapport PDF, historique complet,
 * déclencheurs alimentaires, examens et rendez-vous).
 *
 * Sur la version web, tout reste ouvert.
 */
import { useSyncExternalStore } from 'react'
import { addDays, getTodayKey } from './dateUtils'
import { getNative } from './native'
import { isPlayApp } from './platform'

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
  return import.meta.env.DEV && !getNative()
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

/** Premium a-t-il un sens ici ? (uniquement dans l'appli Google Play) */
export function premiumEnabled(): boolean {
  return isPlayApp()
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
  return devSimulation() ? readDevPremium() : false
}

function readActive(): boolean {
  return !premiumEnabled() || readPurchased() || reviewActive()
}

let active = readActive()
const listeners = new Set<() => void>()

function setActive(purchased: boolean): void {
  const value = purchased || reviewActive() || !premiumEnabled()
  if (value === active) return
  active = value
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.__miciPremiumChanged = (value) => setActive(Boolean(value))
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
  if (devSimulation()) {
    setActive(readDevPremium())
    return active
  }
  const result = (await request('refresh')) as PurchaseResult | undefined
  setActive(Boolean(result?.premium))
  return active
}

export function manageSubscription(): void {
  if (devSimulation()) {
    writeDevPremium(false)
    setActive(false)
    return
  }
  getNative()?.manageSubscription?.()
}
