import { getLanguage, type Language } from './index'

/**
 * Valeurs enregistrées en français dans les données des utilisateurs (tags du journal,
 * aliments suspectés, motifs de décalage, traitements de la liste, vaccins).
 *
 * Elles restent enregistrées en français quelle que soit la langue : ces libellés servent
 * d'identifiants, ce qui garde les anciennes données valables et le comptage du Rapport
 * Médecin exact. Seul l'affichage est traduit.
 */
export const TAG_LABELS_EN = {
  'Écart alimentaire': 'Diet slip-up',
  Stress: 'Stress',
  'Manque de sommeil': 'Lack of sleep',
  'Fin de dose': 'End of dose',
  'Virus / Rhume': 'Virus / Cold',
  Antibiotiques: 'Antibiotics',
  'Hydratation faible': 'Low fluid intake',
  'Activité physique': 'Physical activity',
} as const

export const FOOD_LABELS_EN = {
  'Lactose / Lait': 'Lactose / Milk',
  'Crudités / Fibres': 'Raw vegetables / Fiber',
  Épicé: 'Spicy food',
  Café: 'Coffee',
  'Gras / Frit': 'Fatty / Fried food',
  Sucre: 'Sugar',
  Alcool: 'Alcohol',
  'Gluten / Blé': 'Gluten / Wheat',
} as const

export const SHIFT_REASON_LABELS_EN = {
  'Fièvre / Infection': 'Fever / Infection',
  'Traitement antibiotique': 'Antibiotic treatment',
  'Voyage / Déplacement': 'Travel',
  Oubli: 'Forgot',
  'Avis médical': 'Medical advice',
  'Organisation perso': 'Personal schedule',
  'Report manuel': 'Manual change',
} as const

export const TREATMENT_LABELS_EN = {
  'Méthotrexate 15 mg': 'Methotrexate 15 mg',
  'Imurel / Azathioprine': 'Imuran / Azathioprine',
  'Rinvoq (comprimé)': 'Rinvoq (tablet)',
} as const

export const VACCINE_LABELS_EN = {
  Grippe: 'Influenza (flu)',
  'Covid-19': 'Covid-19',
  Pneumocoque: 'Pneumococcal',
  'Zona (Shingrix)': 'Shingles (Shingrix)',
  'Diphtérie-Tétanos-Polio': 'Diphtheria-Tetanus-Polio',
  'Hépatite B': 'Hepatitis B',
} as const

function toDisplay(labels: Record<string, string>, value: string, language: Language): string {
  if (language === 'fr' || !Object.hasOwn(labels, value)) return value
  return labels[value]
}

/** Retrouve la valeur à enregistrer depuis un libellé saisi dans l'une ou l'autre langue. */
function toStored(labels: Record<string, string>, input: string): string {
  const trimmed = input.trim()
  const key = trimmed.toLowerCase()
  for (const [stored, english] of Object.entries(labels)) {
    if (stored.toLowerCase() === key || english.toLowerCase() === key) return stored
  }
  return trimmed
}

export function displayTag(stored: string, language: Language = getLanguage()): string {
  return toDisplay(TAG_LABELS_EN, stored, language)
}

export function storedTag(input: string): string {
  return toStored(TAG_LABELS_EN, input)
}

export function displayFood(stored: string, language: Language = getLanguage()): string {
  return toDisplay(FOOD_LABELS_EN, stored, language)
}

export function storedFood(input: string): string {
  return toStored(FOOD_LABELS_EN, input)
}

export function displayShiftReason(stored: string, language: Language = getLanguage()): string {
  return toDisplay(SHIFT_REASON_LABELS_EN, stored, language)
}

export function storedShiftReason(input: string): string {
  return toStored(SHIFT_REASON_LABELS_EN, input)
}

export function displayVaccine(stored: string, language: Language = getLanguage()): string {
  return toDisplay(VACCINE_LABELS_EN, stored, language)
}

export function storedVaccine(input: string): string {
  return toStored(VACCINE_LABELS_EN, input)
}

export function displayTreatment(stored: string, language: Language = getLanguage()): string {
  return toDisplay(TREATMENT_LABELS_EN, stored, language)
}
