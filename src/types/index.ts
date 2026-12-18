import type {Profile,Details} from '../utils/profile'
import type { TranslationKey } from '../i18n'

export type InjectionSite =
  | 'cuisse_gauche'
  | 'cuisse_droite'
  | 'ventre_gauche'
  | 'ventre_droite'

export const INJECTION_SITES: {
  id: InjectionSite
  zone: 'Cuisse' | 'Ventre'
  side: 'Gauche' | 'Droite'
}[] = [
  { id: 'cuisse_gauche', zone: 'Cuisse', side: 'Gauche' },
  { id: 'cuisse_droite', zone: 'Cuisse', side: 'Droite' },
  { id: 'ventre_gauche', zone: 'Ventre', side: 'Gauche' },
  { id: 'ventre_droite', zone: 'Ventre', side: 'Droite' },
]

/** Zones d'injection que la personne souhaite utiliser pour la rotation */
export type InjectionZonePreference = 'all' | 'cuisse' | 'ventre'

export const INJECTION_ZONE_OPTIONS: InjectionZonePreference[] = ['all', 'cuisse', 'ventre']

export type InjectionStatus = 'planned' | 'done' | 'shifted'

export interface InjectionRecord {
  route?: import('../utils/care').Route
  medicine?: string
  id?: number
  scheduledDate: string // YYYY-MM-DD
  actualDate?: string // YYYY-MM-DD
  status: InjectionStatus
  site?: InjectionSite
  /** Site du second stylo, quand la dose se fait avec 2 stylos (une prise en 2 injections) */
  site2?: InjectionSite
  doseMg: number // 0 = dose inconnue (non affichée)
  shiftDays?: number
  shiftReason?: string
  notes?: string
  createdAt: string
}

export type StoolConsistency = 'normale' | 'molle' | 'liquide' | 'dure'
export type MoodLevel = 'serein' | 'moyen' | 'anxieux' | 'difficile'
export type SleepQuality = 'bon' | 'moyen' | 'mauvais'

export interface DailyEntry {
  details?: Details
  digestiveLogged?: boolean
  /** Absent : journée d'avant la 1.1.0 ou saisie sans profil, comptée si Crohn est choisi */
  crohnLogged?: boolean
  date: string // YYYY-MM-DD (primary key)
  digestivePain: number // 0 to 5
  jointPain: number // 0 to 5
  fatigue: number // 0 to 5
  migraine?: number // 0 to 5
  feverOrInfection: boolean
  stoolCount?: number
  stoolConsistency?: StoolConsistency
  nocturnalStools?: boolean
  bloodInStools?: boolean
  mood?: MoodLevel
  sleepQuality?: SleepQuality
  waterGlasses?: number
  suspectedFoods?: string[]
  /** Poids du jour en kg (facultatif) */
  weightKg?: number
  /** Signes extra-digestifs / complications (utilisés par le score de Harvey-Bradshaw) */
  crohnSigns?: CrohnSign[]
  tags: string[]
  notes: string
  updatedAt: string
}

/**
 * Complications comptées dans le score de Harvey-Bradshaw (1 point chacune).
 * Les douleurs articulaires viennent déjà du curseur « Douleurs articulaires ».
 */
export type CrohnSign =
  | 'aphtes'
  | 'fissure_anale'
  | 'fistule'
  | 'abces'
  | 'erytheme_noueux'
  | 'uveite'
  | 'pyoderma'

export const CROHN_SIGNS: { id: CrohnSign; hint?: TranslationKey }[] = [
  { id: 'aphtes' },
  { id: 'fissure_anale' },
  { id: 'fistule' },
  { id: 'abces' },
  { id: 'erytheme_noueux', hint: 'journal.signHint.erytheme_noueux' },
  { id: 'uveite', hint: 'journal.signHint.uveite' },
  { id: 'pyoderma', hint: 'journal.signHint.pyoderma' },
]

/** Question à poser au médecin (bloc-notes) */
export interface DoctorQuestion {
  id: string
  text: string
  createdAt: string // YYYY-MM-DD
  /** Date à laquelle la question a été posée (absente = encore à poser) */
  askedAt?: string
}

/** Note libre, indépendante des journées du journal */
export interface MemoNote {
  id: string
  text: string
  createdAt: string // ISO
  updatedAt: string // ISO
}

/** Vaccin enregistré dans le carnet */
export interface VaccinationRecord {
  id: string
  vaccine: string
  date: string // YYYY-MM-DD
  notes?: string
}

/** Examen ou rendez-vous médical (Premium) */
export type AppointmentKind =
  | 'gastro'
  | 'medecin'
  | 'rhumato'
  | 'dermato'
  | 'ophtalmo'
  | 'proctologue'
  | 'nutritionniste'
  | 'psychologue'
  | 'coloscopie'
  | 'irm'
  | 'scanner'
  | 'echo'
  | 'prise_de_sang'
  | 'calprotectine'
  | 'autre'

/** Types proposés dans le menu, en groupes : rendez-vous (spécialistes), examens, autre. */
export const APPOINTMENT_GROUPS: {
  id: 'consultations' | 'exams' | 'other'
  kinds: AppointmentKind[]
}[] = [
  {
    id: 'consultations',
    kinds: [
      'gastro',
      'medecin',
      'rhumato',
      'dermato',
      'ophtalmo',
      'proctologue',
      'nutritionniste',
      'psychologue',
    ],
  },
  {
    id: 'exams',
    kinds: ['coloscopie', 'irm', 'prise_de_sang', 'calprotectine', 'scanner', 'echo'],
  },
  { id: 'other', kinds: ['autre'] },
]

export const APPOINTMENT_KINDS: AppointmentKind[] = APPOINTMENT_GROUPS.flatMap((g) => g.kinds)

export interface Appointment {
  id: string
  kind: AppointmentKind
  /** Précision libre (« Dr Martin », « entéro-IRM »…) */
  label?: string
  date: string // YYYY-MM-DD
  time?: string // HH:MM
  place?: string
  notes?: string
  /** Rappels la veille et le jour même */
  reminder: boolean
}

// Valeurs enregistrées telles quelles dans le journal : ne pas les renommer.
// Leur affichage est traduit par i18n/dataLabels.ts.
export const QUICK_TAGS = [
  'Écart alimentaire',
  'Stress',
  'Manque de sommeil',
  'Fin de dose',
  'Virus / Rhume',
  'Antibiotiques',
  'Hydratation faible',
  'Activité physique',
] as const

export const SUSPECTED_FOOD_PRESETS = [
  'Lactose / Lait',
  'Crudités / Fibres',
  'Épicé',
  'Café',
  'Gras / Frit',
  'Sucre',
  'Alcool',
  'Gluten / Blé',
] as const

export interface LabResult {
 measures?:import("../utils/observations").Measure[]
  id?: number
  date: string // YYYY-MM-DD
  crp?: number // mg/L
  calprotectin?: number // µg/g
  alat?: number // U/L
  asat?: number // U/L
  ggt?: number // U/L
  leukocytes?: number // G/L
  erythrocytes?: number // T/L
  vgm?: number // fL
  notes?: string
  pdfFileName?: string
  pdfBlob?: Blob
  createdAt: string
}

export interface AppSettings {
  care?: import('../utils/care').Care
  seenHighlights?: string
  profiles?: Profile[]
  id: string // 'default'
  treatmentName: string
  cycleDays: number
  lastInjectionDate?: string
  lastInjectionSite?: InjectionSite
  /** Zones utilisées pour la rotation (absent = toutes les zones) */
  injectionZones?: InjectionZonePreference
  /** Nombre de stylos par prise (absent = 1). Avec 2, la dose se fait en 2 injections, une de chaque côté. */
  pensPerDose?: 1 | 2
  reminderDayBefore: boolean
  reminderSameDay: boolean
  reminderHour: string
  theme: 'light' | 'dark'
  onboardingCompleted: boolean
  penStock?: number
  nextDoctorAppointment?: string
  quickReminders?: boolean
  nextLabDate?: string
  doctorName?: string
  doctorPhone?: string
  patientName?: string
  bloodGroup?: string
  allergies?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  emergencyNotes?: string
  priorityCardBlob?: Blob
  priorityCardName?: string
  secondaryCare?: import("../utils/care").Care
  secondaryTreatmentName?: string
  secondaryCycleDays?: number
  secondaryNextDate?: string
  /** Sexe biologique : sert uniquement à choisir les valeurs de référence des bilans */
  patientSex?: PatientSex
  /** Carnet de vaccination */
  vaccinations?: VaccinationRecord[]
  /** Bloc-notes : questions pour le médecin */
  doctorQuestions?: DoctorQuestion[]
  /** Bloc-notes : notes libres */
  memoNotes?: MemoNote[]
  /** Examens et rendez-vous (Premium) */
  appointments?: Appointment[]
}

export type PatientSex = 'F' | 'M'

export type AppTab = 'calendar' | 'journal' | 'labs' | 'report'
