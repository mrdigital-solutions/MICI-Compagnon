/**
 * Pont avec l'application Android (version Google Play, interface embarquée dans l'APK).
 * Sur le web, `window.MiciNative` n'existe pas et toutes ces fonctions laissent le
 * navigateur faire comme avant.
 */

export interface NativeReminder {
  /** Identifiant stable (une alarme par identifiant) */
  id: number
  /** Heure de l'alarme, en millisecondes depuis 1970 */
  at: number
  title: string
  body: string
}

interface MiciNativeApi {
  /** Enregistre le fichier dans Téléchargements ; `open` = l'ouvrir ensuite. Renvoie "ok" ou un message d'erreur. */
  saveFile(name: string, mime: string, base64: string, open: boolean): string
  /** "granted" | "denied" | "default" */
  notificationPermission(): string
  /** Demande l'autorisation ; la réponse arrive via window.__miciNotifResult */
  requestNotificationPermission(): void
  /** Affiche une notification tout de suite */
  notify(title: string, body: string): void
  /** Remplace toutes les alarmes de rappel programmées (JSON de NativeReminder[]) */
  scheduleReminders(json: string): void
  /** Premium actif (dernier état connu) */
  premiumActive?(): boolean
  /** Demande Premium asynchrone ; la réponse arrive via window.__miciBillingResult(reqId, résultat) */
  billing?(action: 'products' | 'buy' | 'refresh', arg: string, reqId: string): void
  /** Ouvre la gestion de l'abonnement dans Google Play */
  manageSubscription?(): void
  /** Mise à jour Google Play : dernier état connu, les suivants arrivent via window.__miciUpdateChanged */
  updateState?(): string
  checkUpdate?(): void
  /** Demande l'accord puis télécharge en arrière-plan */
  startUpdate?(): void
  /** Installe la version téléchargée et relance l'appli */
  installUpdate?(): void
}

declare global {
  interface Window {
    MiciNative?: MiciNativeApi
    __miciNotifResult?: (state: string) => void
    __miciBillingResult?: (reqId: string, result: unknown) => void
    __miciPremiumChanged?: (active: boolean) => void
    __miciUpdateChanged?: (status: string, percent: number) => void
  }
}

export function getNative(): MiciNativeApi | undefined {
  return typeof window === 'undefined' ? undefined : window.MiciNative
}

export function isNativeApp(): boolean {
  return Boolean(getNative())
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/**
 * Enregistre un fichier : dans Téléchargements via Android, sinon téléchargement du navigateur.
 * `open` : ouvrir le fichier ensuite (PDF, agenda) dans l'appli adaptée.
 */
export async function saveBlob(blob: Blob, fileName: string, open = false): Promise<void> {
  const native = getNative()
  if (native) {
    const result = native.saveFile(fileName, blob.type || 'application/octet-stream', await blobToBase64(blob), open)
    if (result !== 'ok') throw new Error(result)
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  // Libération différée : Safari annule le téléchargement si l'URL est révoquée immédiatement
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** Demande l'autorisation des notifications à Android (Android 13 et plus). */
export function requestNativeNotificationPermission(): Promise<string> {
  const native = getNative()
  if (!native) return Promise.resolve('unsupported')
  return new Promise((resolve) => {
    window.__miciNotifResult = (state) => {
      window.__miciNotifResult = undefined
      resolve(state)
    }
    native.requestNotificationPermission()
  })
}
