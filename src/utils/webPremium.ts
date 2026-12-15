/**
 * Premium de l'application web (iPhone, iPad, ordinateur), payé avec Stripe.
 *
 * L'appli garde seulement le reçu (numéro de session Stripe) et la date de fin, hors de la base de
 * données. Le serveur ne reçoit jamais de donnée de santé. Hors connexion, Premium reste actif
 * jusqu'à la date de fin.
 *
 * Interrupteur : sans VITE_PREMIUM_API à la compilation, rien de tout cela n'existe et tout reste
 * ouvert sur le web.
 */
import { webDevice } from './platform'

const API: string = import.meta.env.VITE_PREMIUM_API ?? ''
const LICENSE_KEY = 'mici_web_license'
const PENDING_KEY = 'mici_web_pending'
const DAY_MS = 24 * 60 * 60 * 1000

/** Laisse le temps au renouvellement d'être confirmé (ou à l'appareil de retrouver internet). */
export const GRACE_MS = 3 * DAY_MS
/** Un paiement commencé puis abandonné est oublié après 2 jours (la page Stripe expire en 24 h). */
const PENDING_MS = 2 * DAY_MS
const RECHECK_MS = DAY_MS

export interface WebLicense {
  session: string
  plan: string
  /** Fin de la période payée (ms) ; null = à vie */
  until: number | null
  renews: boolean
  checkedAt: number
}

interface ServerState {
  premium: boolean
  offre?: string
  fin?: number | null
  renouvelle?: boolean
  enAttente?: boolean
}

export type WebCheck = 'active' | 'inactive' | 'pending'

/**
 * Premium web proposé ici ? Pas dans l'appli Google Play (paiement Google obligatoire), ni sur
 * Android dans le navigateur : ces personnes passent à l'appli Google Play.
 */
export function webPremiumEnabled(): boolean {
  if (!API) return false
  const device = webDevice()
  return device !== null && device !== 'android'
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Stockage indisponible : l'achat se retrouve avec l'e-mail de paiement
  }
}

export function isLicenseActive(license: WebLicense | null, now = Date.now()): boolean {
  if (!license?.session) return false
  return license.until === null || now < license.until + GRACE_MS
}

export function webLicense(): WebLicense | null {
  return read<WebLicense>(LICENSE_KEY)
}

export function webLicenseActive(): boolean {
  return webPremiumEnabled() && isLicenseActive(webLicense())
}

/** Nouveau reçu à garder après une réponse du serveur (null : Premium terminé). */
export function applyServerState(session: string, state: ServerState, now: number): WebLicense | null {
  if (!state.premium) return null
  return {
    session,
    plan: state.offre ?? 'monthly',
    until: state.fin ?? null,
    renews: Boolean(state.renouvelle),
    checkedAt: now,
  }
}

async function call<T>(path: string, body?: unknown): Promise<T & { ok: boolean; erreur?: string }> {
  const response = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  const json = (await response.json()) as T & { ok: boolean; erreur?: string }
  // 4xx : réponse claire du serveur (code faux…) ; 5xx : panne, surtout ne rien conclure
  if (response.status >= 500) throw new Error(json.erreur ?? 'serveur')
  return json
}

export interface WebOffer {
  offre: string
  centimes: number
  devise: string
}

export async function fetchWebOffers(): Promise<WebOffer[]> {
  return (await call<{ offres?: WebOffer[] }>('/offres')).offres ?? []
}

/** Ouvre la page de paiement Stripe. Le reçu est gardé avant de partir : il suffit de revenir dans l'appli. */
export async function startWebCheckout(plan: string, language: string): Promise<void> {
  const r = await call<{ session?: string; url?: string }>('/paiement', { offre: plan, langue: language })
  if (!r.ok || !r.session || !r.url) throw new Error(r.erreur ?? 'paiement')
  write(PENDING_KEY, { session: r.session, at: Date.now() })
  window.location.assign(r.url)
}

/**
 * Demande à Stripe (par le serveur) où en est l'achat. Lève une erreur si le serveur est
 * injoignable : dans ce cas, ce qui est enregistré ne change pas.
 */
export async function checkWebPurchase(now = Date.now()): Promise<WebCheck> {
  const pending = read<{ session: string; at: number }>(PENDING_KEY)
  if (pending?.session) {
    const state = await call<ServerState>('/etat', { session: pending.session })
    if (state.ok) {
      const license = applyServerState(pending.session, state, now)
      if (license) {
        write(LICENSE_KEY, license)
        write(PENDING_KEY, null)
        return 'active'
      }
      if (state.enAttente) return 'pending'
      if (now - pending.at > PENDING_MS) write(PENDING_KEY, null)
    }
  }
  const current = webLicense()
  if (!current) return 'inactive'
  const state = await call<ServerState>('/etat', { session: current.session })
  if (state.ok) write(LICENSE_KEY, applyServerState(current.session, state, now))
  return isLicenseActive(webLicense(), now) ? 'active' : 'inactive'
}

/** Faut-il interroger le serveur maintenant ? (paiement en cours, ou dernière vérification ancienne) */
export function needsWebCheck(now = Date.now()): boolean {
  if (!webPremiumEnabled()) return false
  if (read(PENDING_KEY)) return true
  const license = webLicense()
  return license !== null && now - license.checkedAt > RECHECK_MS
}

export type CodeRequest = 'sent' | 'wait' | 'email' | 'error'

/** Nouvel appareil : code envoyé à l'adresse e-mail utilisée pour payer. */
export async function requestWebCode(email: string, language: string): Promise<CodeRequest> {
  try {
    const r = await call('/code', { email, langue: language })
    if (r.ok) return 'sent'
    return r.erreur === 'attendre' ? 'wait' : r.erreur === 'email' ? 'email' : 'error'
  } catch {
    return 'error'
  }
}

export async function redeemWebCode(email: string, code: string): Promise<boolean> {
  const r = await call<{ session?: string }>('/retrouver', { email, code })
  if (!r.ok || !r.session) return false
  write(PENDING_KEY, { session: r.session, at: Date.now() })
  return (await checkWebPurchase()) === 'active'
}

/** Espace client Stripe : factures, carte, résiliation. */
export async function openWebPortal(): Promise<void> {
  const license = webLicense()
  if (!license) return
  const r = await call<{ url?: string }>('/gerer', { session: license.session })
  if (!r.ok || !r.url) throw new Error(r.erreur ?? 'client')
  // Au retour, une résiliation doit se voir tout de suite
  write(LICENSE_KEY, { ...license, checkedAt: 0 })
  window.location.assign(r.url)
}

/** Retour de la page Stripe : lit puis efface « ?premium=… » de l'adresse. */
export function takeCheckoutReturn(): 'merci' | 'annule' | null {
  if (typeof window === 'undefined' || !webPremiumEnabled()) return null
  const url = new URL(window.location.href)
  const value = url.searchParams.get('premium')
  if (value !== 'merci' && value !== 'annule') return null
  url.searchParams.delete('premium')
  window.history.replaceState(window.history.state, '', url)
  return value
}
