import { afterEach, describe, expect, it } from 'vitest'
import { CHANGELOG } from '../config/changelog'
import { APP_VERSION, TREATMENT_PRESETS } from '../config/support'
import { DEFAULT_SETTINGS } from '../db/database'
import {
  INJECTION_SITES,
  INJECTION_ZONE_OPTIONS,
  QUICK_TAGS,
  SUSPECTED_FOOD_PRESETS,
} from '../types'
import { formatDate, formatMonthYear, getWeekdayLabels } from '../utils/dateUtils'
import { buildInjectionIcs } from '../utils/icsCalendar'
import { LAB_MARKERS, formatRefText } from '../utils/labParser'
import { buildReminderText } from '../utils/notifications'
import { buildMedicalReport, formatReportAsText, toPdfSafeText } from '../utils/reportGenerator'
import { isOralTreatment } from '../utils/treatment'
import { VACCINE_PRESETS, getVaccineStatus } from '../utils/vaccines'
import { GENERAL_TIPS, buildTipSequence } from '../utils/wellnessTips'
import {
  FOOD_LABELS_EN,
  TAG_LABELS_EN,
  TREATMENT_LABELS_EN,
  VACCINE_LABELS_EN,
  displayFood,
  displayShiftReason,
  displayTag,
  displayTreatment,
  displayVaccine,
  storedFood,
  storedShiftReason,
  storedTag,
  storedVaccine,
} from './dataLabels'
import { en } from './en'
import { fr, type TranslationKey } from './fr'
import {
  detectLanguage,
  formatNumber,
  getLanguage,
  getLocale,
  resolveLanguage,
  setLanguage,
  t,
  tn,
} from './index'

afterEach(() => setLanguage('fr'))

const keys = Object.keys(fr) as TranslationKey[]

describe('dictionnaires', () => {
  it('ont exactement les mêmes clés en français et en anglais', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
  })

  it("n'ont aucun texte vide", () => {
    for (const key of keys) {
      expect(fr[key].trim(), `fr ${key}`).not.toBe('')
      expect(en[key].trim(), `en ${key}`).not.toBe('')
    }
  })

  it('utilisent les mêmes variables et un gras équilibré', () => {
    for (const key of keys) {
      // Un singulier / pluriel peut se passer du nombre (« every day »)
      const optionalCount = /_(one|other)$/.test(key)
      const vars = (text: string) =>
        [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))]
          .filter((v) => !(optionalCount && v === 'count'))
          .sort()
      expect(vars(en[key]), key).toEqual(vars(fr[key]))
      for (const dict of [fr, en]) {
        expect((dict[key].match(/\*\*/g) ?? []).length % 2, key).toBe(0)
      }
    }
  })

  it('ont toujours le singulier et le pluriel ensemble', () => {
    for (const key of keys) {
      if (key.endsWith('_one')) expect(keys).toContain(key.replace(/_one$/, '_other'))
      if (key.endsWith('_other')) expect(keys).toContain(key.replace(/_other$/, '_one'))
    }
  })

  it("n'emploient ni MICI ni RCH en anglais, sauf pour le nom d'installation", () => {
    for (const key of keys) {
      expect(en[key].replaceAll('MICI Compagnon', ''), key).not.toMatch(/MICI|RCH/)
    }
    expect(keys.filter((k) => en[k].includes('MICI Compagnon')).sort()).toEqual([
      'install.helpIntro',
      'settings.notif.deniedAndroid',
      'settings.notif.deniedIphone',
    ])
  })

  it("couvrent toutes les zones d'injection", () => {
    for (const s of INJECTION_SITES) {
      expect(keys).toContain(`site.${s.id}`)
      expect(keys).toContain(`site.short.${s.id}`)
      expect(keys).toContain(`site.zone.${s.zone}`)
    }
    for (const z of INJECTION_ZONE_OPTIONS) expect(keys).toContain(`zones.${z}`)
  })
})

describe('choix de la langue', () => {
  it('garde le français pour les utilisateurs existants, sans détection', () => {
    expect(resolveLanguage({ onboardingCompleted: true, preferred: ['en-US'] })).toBe('fr')
  })

  it('détecte la langue du téléphone pour les nouveaux utilisateurs', () => {
    expect(resolveLanguage({ onboardingCompleted: false, preferred: ['en-US', 'fr'] })).toBe('en')
    expect(resolveLanguage({ onboardingCompleted: false, preferred: ['fr-CA'] })).toBe('fr')
  })

  it('respecte toujours le choix mémorisé', () => {
    const preferred = ['fr-FR']
    expect(resolveLanguage({ stored: 'en', onboardingCompleted: true, preferred })).toBe('en')
    expect(resolveLanguage({ stored: 'en', onboardingCompleted: false, preferred })).toBe('en')
  })

  it("choisit l'anglais quand aucune langue du téléphone n'est prise en charge", () => {
    expect(detectLanguage(['de-DE', 'es'])).toBe('en')
    expect(detectLanguage(['de-DE', 'fr-CH'])).toBe('fr')
  })
})

describe('textes, dates et nombres', () => {
  it('traduit, insère les valeurs et accorde le pluriel', () => {
    expect(t('calendar.doneOn', { date: '3 nov.' })).toBe('Réalisée le 3 nov.')
    expect(tn('calendar.pens', 0)).toBe('0 stylo')
    expect(tn('calendar.pens', 2)).toBe('2 stylos')
    setLanguage('en')
    expect(getLanguage()).toBe('en')
    expect(tn('calendar.pens', 0)).toBe('0 pens')
    expect(tn('calendar.pens', 1)).toBe('1 pen')
    expect(t('app.name')).toBe('IBD Companion')
    expect(t('app.name', undefined, 'fr')).toBe('MICI Compagnon')
  })

  it('formate selon la langue', () => {
    expect(formatDate('2026-11-23')).toBe('lundi 23 novembre')
    expect(formatMonthYear(2026, 10)).toBe('Novembre 2026')
    expect(getWeekdayLabels()).toEqual(['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'])
    expect(formatNumber(37.5)).toBe('37,5')
    setLanguage('en')
    expect(formatDate('2026-11-23')).toMatch(/Monday.*23/)
    expect(formatMonthYear(2026, 10)).toBe('November 2026')
    expect(getWeekdayLabels()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    expect(formatNumber(37.5)).toBe('37.5')
  })

  it("suit la variante d'anglais du téléphone", () => {
    expect(getLocale('en', ['fr-FR', 'en-US'])).toBe('en-US')
    expect(getLocale('en', ['de-DE'])).toBe('en-GB')
    expect(getLocale('fr', ['en-US'])).toBe('fr-FR')
  })
})

describe('valeurs enregistrées en français', () => {
  it('chaque tag et chaque aliment proposé a un libellé anglais', () => {
    expect(Object.keys(TAG_LABELS_EN).sort()).toEqual([...QUICK_TAGS].sort())
    expect(Object.keys(FOOD_LABELS_EN).sort()).toEqual([...SUSPECTED_FOOD_PRESETS].sort())
  })

  it("fait l'aller-retour sans changer la valeur enregistrée", () => {
    for (const tag of QUICK_TAGS) expect(storedTag(displayTag(tag, 'en'))).toBe(tag)
    for (const food of SUSPECTED_FOOD_PRESETS) {
      expect(storedFood(displayFood(food, 'en'))).toBe(food)
    }
    expect(storedShiftReason(displayShiftReason('Oubli', 'en'))).toBe('Oubli')
    expect(storedTag(' antibiotics ')).toBe('Antibiotiques')
  })

  it('laisse intacts les libellés personnels', () => {
    expect(displayTag('Mariage', 'en')).toBe('Mariage')
    expect(displayTag('constructor', 'en')).toBe('constructor')
    expect(storedTag('Wedding')).toBe('Wedding')
  })

  it('un tag choisi en anglais est compté par le Rapport Médecin comme en français', () => {
    const report = buildMedicalReport({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      settings: DEFAULT_SETTINGS,
      injections: [],
      labResults: [],
      dailyEntries: [
        {
          date: '2026-11-10',
          digestivePain: 0,
          jointPain: 0,
          fatigue: 0,
          feverOrInfection: false,
          suspectedFoods: [storedFood('Coffee')],
          tags: ['Antibiotics', 'Virus / Cold', 'End of dose'].map(storedTag),
          notes: '',
          updatedAt: '',
        },
      ],
    })
    expect(report.antibioticDays).toBe(1)
    expect(report.virusDays).toBe(1)
    expect(report.peakDays).toHaveLength(1)
    expect(report.topSuspectedFoods).toEqual([{ food: 'Café', count: 1 }])
  })

  it("les traitements traduits sont dans la liste et gardent leur voie d'administration", () => {
    const presets = TREATMENT_PRESETS.map((p) => p.name)
    for (const stored of Object.keys(TREATMENT_LABELS_EN)) {
      expect(presets).toContain(stored)
      const label = displayTreatment(stored, 'en')
      expect(isOralTreatment(label), label).toBe(isOralTreatment(stored))
    }
  })
})

describe('textes construits hors des écrans', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    treatmentName: 'Méthotrexate 15 mg',
    cycleDays: 7,
    vaccinations: [{ id: '1', vaccine: 'Grippe', date: '2026-10-10' }],
    doctorQuestions: [{ id: 'q', text: 'My question', createdAt: '2026-11-01' }],
  }
  const planned = {
    id: 1,
    scheduledDate: '2026-11-24',
    status: 'planned' as const,
    site: 'cuisse_gauche' as const,
    doseMg: 15,
    createdAt: '',
  }
  const build = () =>
    formatReportAsText(
      buildMedicalReport({
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        settings,
        includeNotes: true,
        injections: [
          { ...planned, id: 2, status: 'done', scheduledDate: '2026-11-10', actualDate: '2026-11-10' },
          { ...planned, id: 3, status: 'shifted', shiftDays: 3, shiftReason: 'Oubli' },
          planned,
        ],
        labResults: [
          { date: '2026-10-05', crp: 4.2, createdAt: '' },
          { date: '2026-11-05', crp: 12.5, calprotectin: 30, createdAt: '' },
        ],
        dailyEntries: [1, 2].map((n) => ({
          date: `2026-11-0${n}`,
          digestivePain: 4,
          jointPain: 3,
          fatigue: 3,
          migraine: 3,
          feverOrInfection: true,
          stoolCount: 5,
          stoolConsistency: 'liquide' as const,
          nocturnalStools: true,
          bloodInStools: true,
          weightKg: n === 1 ? 70.5 : 66,
          suspectedFoods: ['Café', 'coffee'],
          tags: ['Fin de dose', 'Cold', 'Antibiotics'],
          notes: 'My note',
          updatedAt: '',
        })),
      }),
    )

  it('le rapport est entièrement en anglais, avec les tags et motifs traduits', () => {
    setLanguage('en')
    const text = build()
    expect(text).toContain('FOLLOW-UP REPORT — IBD (Methotrexate 15 mg)')
    expect(text).toContain('moved by +3 days (Forgot)')
    expect(text).toContain('virus/cold 2 d, antibiotics 2 d')
    expect(text).toContain('Coffee (2x)')
    expect(text).toContain('End of dose (2x)')
    expect(text).toContain('12.5 mg/L (ref. < 5.0) [Out of range] (previous: 4.2 on')
    expect(text).toContain('Influenza (flu): last on')
    expect(text).toContain('[Weight loss >= 5%]')
    // Aucun mot accentué ni terme français oublié, et tout est imprimable dans le PDF
    expect(text).not.toMatch(/[éèêàçùîô]|MICI|RCH|\bj\b|moyenne|jours?\b/i)
    expect(toPdfSafeText(text)).not.toContain('?')
  })

  it('le rapport français garde sa forme', () => {
    const text = build()
    expect(text).toContain('BILAN DE SUIVI — MICI (Méthotrexate 15 mg)')
    expect(text).toContain('décalée de +3 j (Oubli)')
    expect(text).toContain('2 j Virus/Rhume, 2 j Antibiotiques')
    expect(text).toContain('Café (2x)')
    expect(text).toContain('12,5 mg/L (réf. < 5,0) [Hors norme] (précédent : 4,2 le 5 oct.)')
    expect(text).toContain('Grippe : dernier le 10 oct. — Fait cette saison')
  })

  it('la notification et le fichier agenda suivent la langue', () => {
    expect(buildReminderText(planned, 'Humira 40 mg', 1)).toEqual({
      title: 'Rappel J-1 : Injection Humira 40 mg demain',
      body: 'Pensez à sortir votre stylo demain. Zone recommandée : Cuisse gauche.',
    })
    const frIcs = buildInjectionIcs(planned, 'Humira 40 mg')
    setLanguage('en')
    expect(buildReminderText(planned, 'Imurel / Azathioprine', 0)).toEqual({
      title: 'Today: Imuran / Azathioprine dose',
      body: 'Your dose is due today.',
    })
    const enIcs = buildInjectionIcs(planned, 'Humira 40 mg')
    expect(enIcs).toContain('SUMMARY:Humira 40 mg injection (Left thigh)')
    expect(enIcs).toContain('PRODID:-//IBD Companion//EN')
    // Même évènement dans les deux langues : réimporter ne crée pas de doublon
    const uid = (ics: string) => ics.match(/^UID:.*$/m)?.[0]
    expect(uid(enIcs)).toBe(uid(frIcs))
  })

  it('chaque conseil général a ses textes', () => {
    for (const tip of GENERAL_TIPS) {
      expect(keys).toContain(`tip.${tip.id}.category`)
      expect(keys).toContain(`tip.${tip.id}.text`)
    }
    setLanguage('en')
    for (const tip of buildTipSequence({ today: '2026-11-23', settings })) {
      expect(tip.text, tip.id).toBeTruthy()
      expect(tip.text, tip.id).not.toMatch(/[éèêàç]/)
    }
  })

  it('chaque marqueur a son nom et sa norme dans la langue', () => {
    for (const m of LAB_MARKERS) {
      expect(keys).toContain(`lab.${m.key}.label`)
      expect(keys).toContain(`lab.${m.key}.short`)
    }
    expect(formatRefText('4.10 – 10.80')).toBe('4,10 – 10,80')
    expect(formatRefText('< 50')).toBe('< 50')
    setLanguage('en')
    expect(formatRefText('4.10 – 10.80')).toBe('4.10 – 10.80')
  })

  it('les vaccins restent enregistrés en français et leur suivi fonctionne en anglais', () => {
    expect(Object.keys(VACCINE_LABELS_EN).sort()).toEqual(VACCINE_PRESETS.map((p) => p.name).sort())
    for (const p of VACCINE_PRESETS) expect(storedVaccine(displayVaccine(p.name, 'en'))).toBe(p.name)
    setLanguage('en')
    const zona = VACCINE_PRESETS.find((p) => p.id === 'zona')!
    const record = { id: '1', vaccine: storedVaccine('shingles (shingrix)'), date: '2026-10-01' }
    expect(getVaccineStatus(zona, [record], '2026-11-01').text).toMatch(/Dose 2 around .*Nov.*2026/)
  })

  it('les Nouveautés existent à l’identique dans les deux langues', () => {
    expect(CHANGELOG.en.map((r) => r.items.length)).toEqual(CHANGELOG.fr.map((r) => r.items.length))
    for (const list of [CHANGELOG.fr, CHANGELOG.en]) {
      expect(list[0].version.startsWith(APP_VERSION.replace(/\.0$/, ''))).toBe(true)
    }
  })
})
