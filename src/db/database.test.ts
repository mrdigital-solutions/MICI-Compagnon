import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BackupFormatError,
  DEFAULT_SETTINGS,
  applyInjectionZonesToPlanned,
  applyPensPerDoseToPlanned,
  applyTreatmentToPlanned,
  base64ToBytes,
  getNextRecommendedSite,
  getPairedSite,
  bytesToBase64,
  db,
  ensureUpcomingInjections,
  exportAllDataToJson,
  initializeInjectionSchedule,
  markInjectionDone,
  parseBackupJson,
  restoreBackup,
} from './database'

async function planned() {
  return db.injections.where('status').equals('planned').sortBy('scheduledDate')
}

beforeEach(async () => {
  await Promise.all([
    db.injections.clear(),
    db.dailyEntries.clear(),
    db.labResults.clear(),
    db.settings.clear(),
  ])
  await db.settings.put({ ...DEFAULT_SETTINGS })
})

describe('planning des injections', () => {
  it('utilise la dose du traitement choisi (pas 80 mg par défaut)', async () => {
    await initializeInjectionSchedule({
      treatmentName: 'Humira 40 mg',
      nextInjectionDate: '2026-12-01',
      cycleDays: 14,
      lastSite: 'cuisse_gauche',
      horizonCount: 3,
    })
    const list = await planned()
    expect(list.map((i) => i.doseMg)).toEqual([40, 40, 40])
    expect(list.map((i) => i.scheduledDate)).toEqual(['2026-12-01', '2026-12-15', '2026-12-29'])
    expect(list[0].site).toBe('cuisse_droite')

    // Les injections ajoutées automatiquement gardent la bonne dose
    await ensureUpcomingInjections(5)
    const extended = await planned()
    expect(extended).toHaveLength(5)
    expect(extended.every((i) => i.doseMg === 40)).toBe(true)
  })

  it('décompte un stylo et fait tourner les sites pour un injectable', async () => {
    await db.settings.update('default', { penStock: 3 })
    await initializeInjectionSchedule({
      treatmentName: 'Yuflima 80 mg',
      nextInjectionDate: '2026-12-01',
      cycleDays: 14,
      horizonCount: 3,
    })
    const [first] = await planned()
    await markInjectionDone({ injectionId: first.id!, site: 'ventre_gauche', actualDate: '2026-12-02' })

    const settings = await db.settings.get('default')
    expect(settings?.penStock).toBe(2)
    expect(settings?.lastInjectionSite).toBe('ventre_gauche')
    const next = await planned()
    expect(next[0].scheduledDate).toBe('2026-12-16')
    expect(next[0].site).toBe('ventre_droite')
  })

  it("ne gère ni site ni stock pour un traitement oral", async () => {
    await db.settings.update('default', { penStock: 3 })
    await initializeInjectionSchedule({
      treatmentName: 'Imurel / Azathioprine',
      nextInjectionDate: '2026-12-01',
      cycleDays: 1,
      lastSite: 'cuisse_gauche',
      horizonCount: 3,
    })
    const list = await planned()
    expect(list.every((i) => i.site === undefined)).toBe(true)
    expect(list[1].scheduledDate).toBe('2026-12-02')

    await markInjectionDone({ injectionId: list[0].id!, site: 'cuisse_droite', actualDate: '2026-12-01' })
    const settings = await db.settings.get('default')
    expect(settings?.penStock).toBe(3)
    const done = await db.injections.get(list[0].id!)
    expect(done?.site).toBeUndefined()
  })

  it('2 stylos par prise : deux sites, stock -2 et rotation des paires', async () => {
    await db.settings.update('default', { penStock: 5, injectionZones: 'all' })
    await initializeInjectionSchedule({
      treatmentName: 'Yuflima 80 mg',
      nextInjectionDate: '2026-12-01',
      cycleDays: 14,
      lastSite: 'ventre_droite',
      horizonCount: 3,
    })
    await applyPensPerDoseToPlanned(2)
    expect((await db.settings.get('default'))?.pensPerDose).toBe(2)
    // Cuisses, puis ventre, puis cuisses : le repère est toujours le côté gauche
    expect((await planned()).map((i) => i.site)).toEqual([
      'cuisse_gauche',
      'ventre_gauche',
      'cuisse_gauche',
    ])

    const [first] = await planned()
    await markInjectionDone({ injectionId: first.id!, site: 'cuisse_gauche', actualDate: '2026-12-01' })
    const done = await db.injections.get(first.id!)
    expect(done?.site).toBe('cuisse_gauche')
    expect(done?.site2).toBe('cuisse_droite')
    expect((await db.settings.get('default'))?.penStock).toBe(3)
    // Jamais de stock négatif
    await db.settings.update('default', { penStock: 1 })
    const [second] = await planned()
    await markInjectionDone({ injectionId: second.id!, site: 'ventre_gauche', actualDate: '2026-12-15' })
    expect((await db.settings.get('default'))?.penStock).toBe(0)
  })

  it('1 stylo par prise : aucun second site, stock -1 (comportement inchangé)', async () => {
    await db.settings.update('default', { penStock: 3 })
    await initializeInjectionSchedule({
      treatmentName: 'Yuflima 80 mg',
      nextInjectionDate: '2026-12-01',
      cycleDays: 14,
      horizonCount: 2,
    })
    const [first] = await planned()
    await markInjectionDone({ injectionId: first.id!, site: 'cuisse_gauche', actualDate: '2026-12-01' })
    expect((await db.injections.get(first.id!))?.site2).toBeUndefined()
    expect((await db.settings.get('default'))?.penStock).toBe(2)
  })

  it('paires : zones choisies et côté opposé', () => {
    expect(getPairedSite('cuisse_gauche')).toBe('cuisse_droite')
    expect(getPairedSite('ventre_droite')).toBe('ventre_gauche')
    expect(getNextRecommendedSite(undefined, 'cuisse', true)).toBe('cuisse_gauche')
    expect(getNextRecommendedSite('cuisse_gauche', 'cuisse', true)).toBe('cuisse_gauche')
    expect(getNextRecommendedSite('cuisse_droite', 'ventre', true)).toBe('ventre_gauche')
    expect(getNextRecommendedSite('cuisse_gauche', 'all', true)).toBe('ventre_gauche')
    expect(getNextRecommendedSite('ventre_droite', 'all', true)).toBe('cuisse_gauche')
    expect(getNextRecommendedSite(undefined, 'all', true)).toBe('cuisse_gauche')
  })

  it('met à jour dose et sites des prises prévues lors du changement de traitement', async () => {
    await initializeInjectionSchedule({
      treatmentName: 'Yuflima 80 mg',
      nextInjectionDate: '2026-12-01',
      cycleDays: 14,
      horizonCount: 2,
    })
    await applyTreatmentToPlanned('Stelara 90 mg')
    expect((await planned()).map((i) => i.doseMg)).toEqual([90, 90])

    await applyTreatmentToPlanned('Rinvoq (comprimé)')
    const oral = await planned()
    expect(oral.every((i) => i.site === undefined && i.doseMg === 0)).toBe(true)
  })
})

describe('sauvegarde et restauration', () => {
  it('encode et décode le base64 sans perte', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 37, 80, 68, 70])
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes))
  })

  it('conserve les PDF et la carte de priorité dans le fichier de sauvegarde', async () => {
    await db.labResults.add({ date: '2026-11-01', crp: 3, createdAt: '' })
    await db.settings.update('default', { patientName: 'Test' })
    // Les Blob ne passent pas par fake-indexeddb : on vérifie l'encodage via le format exporté
    const json = await exportAllDataToJson()
    const raw = JSON.parse(json)
    raw.data.labResults[0].pdfBlob = {
      __blob: true,
      type: 'application/pdf',
      data: bytesToBase64(new TextEncoder().encode('%PDF-1.4')),
    }
    raw.data.settings[0].priorityCardBlob = {
      __blob: true,
      type: 'image/png',
      data: bytesToBase64(new Uint8Array([137, 80, 78, 71])),
    }
    const parsed = parseBackupJson(JSON.stringify(raw))
    const pdf = parsed.labResults[0].pdfBlob!
    expect(pdf.type).toBe('application/pdf')
    expect(await pdf.text()).toBe('%PDF-1.4')
    expect(parsed.settings[0].priorityCardBlob?.type).toBe('image/png')
    expect(parsed.settings[0].patientName).toBe('Test')
  })

  it('restaure les données exportées', async () => {
    await db.dailyEntries.put({
      date: '2026-11-10',
      digestivePain: 2,
      jointPain: 0,
      fatigue: 1,
      feverOrInfection: false,
      tags: ['Stress'],
      notes: 'ok',
      updatedAt: '',
    })
    const json = await exportAllDataToJson()
    await db.dailyEntries.clear()

    await restoreBackup(parseBackupJson(json))
    expect((await db.dailyEntries.get('2026-11-10'))?.tags).toEqual(['Stress'])
  })

  it('refuse un fichier invalide sans toucher aux données', async () => {
    await db.labResults.add({ date: '2026-11-01', crp: 3, createdAt: '' })
    expect(() => parseBackupJson('pas du json')).toThrow(BackupFormatError)
    expect(() => parseBackupJson('{"data":{"injections":[{"status":"planned"}]}}')).toThrow(
      /Injection n°1/,
    )
    expect(() => parseBackupJson('{"app":"autre","data":{}}')).toThrow(/autre application/)
    expect(() => parseBackupJson('{"version":99,"data":{}}')).toThrow(/plus récente/)
    expect(await db.labResults.count()).toBe(1)
  })

  it('accepte les anciennes sauvegardes (version 1, sans fichiers joints)', () => {
    const v1 = JSON.stringify({
      version: 1,
      app: 'mici-compagnon',
      data: {
        injections: [{ id: 1, scheduledDate: '2026-10-01', status: 'done', doseMg: 80, createdAt: '' }],
        dailyEntries: [],
        labResults: [{ id: 1, date: '2026-10-02', crp: 4, createdAt: '' }],
        settings: [{ id: 'default', treatmentName: 'Yuflima 80 mg', cycleDays: 14 }],
      },
    })
    const parsed = parseBackupJson(v1)
    expect(parsed.injections).toHaveLength(1)
    expect(parsed.labResults[0].pdfBlob).toBeUndefined()
    expect(parsed.settings[0].reminderHour).toBe('09:00')
  })

  it('garde le poids, les vaccins, les questions et les notes, en écartant les entrées invalides', () => {
    const json = JSON.stringify({
      version: 2,
      app: 'mici-compagnon',
      data: {
        dailyEntries: [{ date: '2026-11-01', weightKg: 71.5, crohnSigns: ['aphtes', 3] }],
        settings: [
          {
            id: 'default',
            vaccinations: [{ id: 'v', vaccine: 'Grippe', date: '2026-10-10' }, { id: 'x', vaccine: 'Grippe' }],
            doctorQuestions: [{ id: 'q', text: 'Question ?', createdAt: '2026-11-02' }, { text: 'sans id' }],
            memoNotes: [{ id: 'm', text: 'Note', createdAt: 'a', updatedAt: 'b' }, 'texte'],
          },
        ],
      },
    })
    const parsed = parseBackupJson(json)
    expect(parsed.dailyEntries[0].weightKg).toBe(71.5)
    expect(parsed.dailyEntries[0].crohnSigns).toEqual(['aphtes'])
    expect(parsed.settings[0].vaccinations).toHaveLength(1)
    expect(parsed.settings[0].doctorQuestions).toHaveLength(1)
    expect(parsed.settings[0].memoNotes).toHaveLength(1)
  })
})

describe('zones d\'injection préférées', () => {
  it('alterne uniquement les cuisses', () => {
    expect(getNextRecommendedSite('cuisse_gauche', 'cuisse')).toBe('cuisse_droite')
    expect(getNextRecommendedSite('cuisse_droite', 'cuisse')).toBe('cuisse_gauche')
    expect(getNextRecommendedSite(undefined, 'cuisse')).toBe('cuisse_gauche')
  })

  it('passe du ventre aux cuisses en changeant de côté', () => {
    expect(getNextRecommendedSite('ventre_gauche', 'cuisse')).toBe('cuisse_droite')
    expect(getNextRecommendedSite('ventre_droite', 'cuisse')).toBe('cuisse_gauche')
    expect(getNextRecommendedSite('cuisse_droite', 'ventre')).toBe('ventre_gauche')
  })

  it('garde la rotation complète par défaut', () => {
    expect(getNextRecommendedSite('cuisse_droite')).toBe('ventre_gauche')
    expect(getNextRecommendedSite('ventre_droite', 'all')).toBe('cuisse_gauche')
  })

  it('recalcule les prises prévues et les suivantes restent dans les cuisses', async () => {
    await initializeInjectionSchedule({
      nextInjectionDate: '2026-01-05',
      cycleDays: 14,
      lastSite: 'ventre_droite',
      horizonCount: 6,
    })
    await applyInjectionZonesToPlanned('cuisse')
    const sites = (await planned()).map((p) => p.site)
    expect(sites).toEqual([
      'cuisse_gauche',
      'cuisse_droite',
      'cuisse_gauche',
      'cuisse_droite',
      'cuisse_gauche',
      'cuisse_droite',
    ])

    const first = (await planned())[0]
    await markInjectionDone({ injectionId: first.id!, site: 'cuisse_gauche', actualDate: '2026-01-05' })
    const after = (await planned()).map((p) => p.site)
    expect(after.every((s) => s === 'cuisse_gauche' || s === 'cuisse_droite')).toBe(true)
    expect(after[0]).toBe('cuisse_droite')
  })
})
