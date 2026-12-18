/**
 * Remplacez cette URL par votre lien Ko-fi, PayPal.me ou Buy Me a Coffee
 * dès que votre page de don est créée.
 */
export const DONATION_URL = 'https://ko-fi.com/micicompagnon'

/** Conversation Messenger avec la page Facebook MICI Compagnon (retours, idées, bugs). */
export const FEEDBACK_URL = 'https://m.me/61596434231213'

export interface TreatmentPreset {
  name: string
  cycleDays: number
  /** Traitement par voie orale (pas de site d'injection ni de stock de stylos) */
  isOral?: boolean
  /** Perfusion intraveineuse à l'hôpital */
  isInfusion?: boolean
}

export const APP_VERSION = '1.2.0'

/** Contact de l'éditeur (donateurs, questions) */
export const CONTACT_EMAIL = 'contact@mrdigitalsolutions.fr'

export const COPYRIGHT = '© 2026 MR Digital Solutions'

export const TREATMENT_PRESETS: TreatmentPreset[] = [
  { name: 'Yuflima 80 mg', cycleDays: 14 },
  { name: 'Yuflima 40 mg', cycleDays: 14 },
  { name: 'Humira 40 mg', cycleDays: 14 },
  { name: 'Stelara 90 mg', cycleDays: 56 },
  { name: 'Skyrizi 360 mg', cycleDays: 56 },
  { name: 'Entyvio 108 mg', cycleDays: 14 },
  { name: 'Remicade / Infliximab', cycleDays: 56, isInfusion: true },
  { name: 'Entyvio 300 mg (perfusion)', cycleDays: 56, isInfusion: true },
  { name: 'Méthotrexate 15 mg', cycleDays: 7 },
  { name: 'Imurel / Azathioprine', cycleDays: 1, isOral: true },
  { name: 'Rinvoq (comprimé)', cycleDays: 1, isOral: true },
]
