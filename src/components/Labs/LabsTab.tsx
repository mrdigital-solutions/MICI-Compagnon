import { FileText, FileUp, FlaskConical, Plus, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/database'
import { quickWrite } from '../../db/dbHealth'
import { useI18n } from '../../i18n'
import type { LabResult } from '../../types'
import { formatShortDate } from '../../utils/dateUtils'

import { ImportLabModal } from './ImportLabModal'
import { VaccinationSection } from './VaccinationSection'
import { getNative, saveBlob } from '../../utils/native'
import { openPaywall, usePremium } from '../../utils/premium'
import { PremiumBadge } from '../Premium/PremiumLock'

import { series, measures, label, decimal } from '../../utils/observations'
import { Overview } from './Overview'
import { Badge } from './MeasureEditor'
export function LabsTab() {
  const { language, t } = useI18n()
  const [modalMode, setModalMode] = useState<'import' | 'manual' | null>(null)
  const [autoRead, setAutoRead] = useState(false)
  const premium = usePremium()

  const labResults = useLiveQuery(() => db.labResults.orderBy('date').toArray(), [])
  const [editing, setEditing] = useState<LabResult>()
  const data = useMemo(() => series(labResults ?? []), [labResults])
  const fr = language === 'fr'
  const reversedResults = useMemo(() => [...(labResults ?? [])].reverse(), [labResults])

  async function handleDelete(id?: number) {
    if (id === undefined) return
    await quickWrite(() => db.labResults.delete(id))
  }

  function handleOpenStoredPdf(blob: Blob, fileName?: string) {
    const native = getNative()
    if (native) {
      void saveBlob(
        blob.type ? blob : new Blob([blob], { type: 'application/pdf' }),
        fileName || 'bilan.pdf',
        true,
      )
      return
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    if (fileName) a.download = fileName
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('labs.title')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('labs.subtitle')}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (premium ? setModalMode('import') : openPaywall('labImport'))}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-sm shadow-teal-600/20 transition-all"
          >
            <FileUp className="w-4 h-4" />
            {t('labs.import')}
            {!premium && <PremiumBadge />}
          </button>
          <button
            type="button"
            onClick={() => setModalMode('manual')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50"
          >
            <Plus className="w-4 h-4" />
            {t('labs.manual')}
          </button>
        </div>
      </section>

      <Overview data={data} />
      <details className="rounded-2xl bg-white dark:bg-slate-900 p-4 text-slate-800 dark:text-white">
        <summary className="cursor-pointer font-bold">
          {fr ? 'Historique des bilans' : 'Lab history'} ({reversedResults.length})
          <span className="block mt-1 text-xs font-medium text-teal-700 dark:text-teal-300">
            {fr ? 'Modifier un bilan ou relire son PDF' : 'Edit a report or read its PDF again'}
          </span>
        </summary>
        {!reversedResults.length && (
          <p className="mt-3 text-sm">
            {fr ? 'Aucun bilan enregistré sur cet appareil.' : 'No reports saved on this device.'}
          </p>
        )}
        {reversedResults.map((row) => (
          <article key={row.id} className="border-t mt-3 pt-3 text-sm">
            <b>
              {formatShortDate(row.date)} {row.date.slice(0, 4)}
            </b>
            <div className="flex flex-wrap gap-2 my-2">
              {row.pdfBlob instanceof Blob ? (
                <button
                  className="rounded-xl px-3 py-2 bg-teal-700 text-white font-semibold"
                  onClick={() => {
                    setAutoRead(true)
                    setEditing(row)
                    setModalMode('manual')
                  }}
                >
                  {fr ? 'Relire le PDF' : 'Read PDF again'}
                </button>
              ) : (
                <span className="text-xs self-center">{fr ? 'Aucun PDF joint' : 'No PDF attached'}</span>
              )}
              <button
                className="rounded-xl px-3 py-2 bg-teal-50 text-teal-900 font-semibold"
                onClick={() => {
                  setEditing(row)
                  setModalMode('manual')
                }}
              >
                {fr ? 'Modifier' : 'Edit'}
              </button>
              {row.pdfBlob instanceof Blob && (
                <button
                  className="p-2"
                  aria-label={fr ? 'Ouvrir le PDF' : 'Open PDF'}
                  onClick={() => handleOpenStoredPdf(row.pdfBlob!, row.pdfFileName)}
                >
                  <FileText size={19} />
                </button>
              )}
            </div>
            <details>
              <summary className="cursor-pointer">
                {fr ? 'Voir les mesures' : 'View results'} ({measures(row).length})
              </summary>
              {measures(row).map((m, i) => (
                <div key={i} className="flex items-center justify-between gap-2 py-2 break-all">
                  <span>
                    {label(m)} ·{' '}
                    <b>
                      {decimal(m.value)} {m.unit}
                    </b>{' '}
                    {m.ref && ' (' + decimal(m.ref) + ')'}
                  </span>
                  <Badge row={m} />
                </div>
              ))}
              <p className="break-words">{row.notes}</p>
              <div className="flex justify-between py-2 text-teal-700 dark:text-teal-300">
                {' '}
                <button
                  aria-label={fr ? 'Supprimer' : 'Delete'}
                  onClick={() => {
                    if (confirm(fr ? 'Supprimer ce bilan ?' : 'Delete report?')) void handleDelete(row.id)
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </details>
          </article>
        ))}
      </details>

      <details className="rounded-2xl bg-white dark:bg-slate-900 p-4 text-slate-800 dark:text-white">
        <summary className="font-bold cursor-pointer">{t('vaccine.title')}</summary>
        <VaccinationSection />
      </details>

      {modalMode && (
        <ImportLabModal
          autoRead={autoRead}
          initial={editing}
          initialMode={modalMode}
          onClose={() => {
            setAutoRead(false)
            setEditing(undefined)
            setModalMode(null)
          }}
        />
      )}
    </div>
  )
}
