import { AlertCircle, CheckCircle2, ClipboardPaste, FileUp, Loader2, Sparkles, X } from 'lucide-react'
import { useRef, useState, useEffect } from 'react'
import { db } from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { useI18n } from '../../i18n'
import { SaveError } from '../Common/SaveError'
import { usePremium } from '../../utils/premium'
import { formatDate, getTodayKey } from '../../utils/dateUtils'
import type { LabResult } from '../../types'
import { parseLabText, type ParsedLabDraft } from '../../utils/labParser'
import {
  type Measure,
  measures,
  withMeasures,
  extractMeasures,
  keyFor,
  valid,
} from '../../utils/observations'
import { MeasureEditor } from './MeasureEditor'
interface ImportLabModalProps {
  autoRead?: boolean
  initial?: LabResult
  initialMode?: 'import' | 'manual'
  onClose: () => void
}

export function ImportLabModal({ autoRead, initial, initialMode = 'import', onClose }: ImportLabModalProps) {
  const { language, t, tn } = useI18n()
  const premium = usePremium()
  const [mode, setMode] = useState<'pdf' | 'text' | 'manual'>(
    initialMode === 'manual' || !premium ? 'manual' : 'pdf',
  )
  const [rawText, setRawText] = useState('')
  const [parsing, setParsing] = useState(false)
  const [parseMessage, setParseMessage] = useState<{
    type: 'success' | 'warning'
    text: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Date pour laquelle l'utilisateur a confirmé la fusion avec un bilan existant
  const [mergeConfirmedFor, setMergeConfirmedFor] = useState<string | null>(null)
  const [mergeWarning, setMergeWarning] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [draft, setDraft] = useState<ParsedLabDraft>(() => initial ?? { date: getTodayKey(), notes: '' })
  const [rows, setRows] = useState<Measure[]>(() => (initial ? measures(initial) : []))

  const [changes, setChanges] = useState<string[]>([])
  const started = useRef(false)
  useEffect(() => {
    if (autoRead && !started.current) {
      started.current = true
      void reread()
    }
  }, [autoRead])
  async function reread() {
    if (!initial?.pdfBlob || parsing) return
    setParsing(true)
    setSaveError(null)
    const fr = language === 'fr'
    try {
      const { extractTextFromPdf } = await import('../../utils/pdfText')
      const text = await extractTextFromPdf(
        new File([initial.pdfBlob], 'import.pdf', { type: 'application/pdf' }),
      )
      const parsed = parseLabText(text)
      if (parsed.date !== initial.date) {
        setSaveError(
          fr
            ? 'La date détectée diffère de celle du bilan. Vérifiez le PDF.'
            : 'Report dates differ. Check the PDF.',
        )
        return
      }
      const found = extractMeasures(text, parsed)
      if (!found.length) throw Error()
      const next = [...rows],
        diff: string[] = []
      let added = 0
      for (const m of found) {
        const i = next.findIndex((old) => keyFor(old) === keyFor(m))
        if (i < 0) {
          next.push(m)
          added++
          continue
        }
        const old = next[i]
        const ref = m.ref || old.ref
        if (m.value !== old.value || ref !== old.ref) {
          diff.push(
            m.name +
              ' · ' +
              old.value +
              ' ' +
              old.unit +
              ' (' +
              (old.ref || '—') +
              ') → ' +
              m.value +
              ' ' +
              m.unit +
              ' (' +
              (ref || '—') +
              ')',
          )
          next[i] = { ...m, ref }
        }
      }
      setChanges(diff)
      setRows(next)
      setParseMessage({
        type: 'success',
        text: fr
          ? added + ' ajout(s), ' + diff.length + ' modification(s) proposées. Vérifiez avant d’enregistrer.'
          : added + ' additions, ' + diff.length + ' proposed changes. Check before saving.',
      })
    } catch {
      setSaveError(fr ? 'Lecture impossible. Bilan inchangé.' : 'Could not read the file. No changes made.')
    } finally {
      setParsing(false)
    }
  }
  function applyParsedText(text: string, sourceLabel: string, extra?: Partial<ParsedLabDraft>) {
    const parsed = parseLabText(text)
    const detected = extractMeasures(text, parsed)
    setRows(detected)
    const foundCount = detected.length
    setDraft({ ...parsed, ...extra, notes: [sourceLabel, parsed.notes].filter(Boolean).join(' · ') })
    if (foundCount > 0) {
      setParseMessage({
        type: 'success',
        text: tn('import.found', foundCount),
      })
    } else {
      setParseMessage({
        type: 'warning',
        text: text.trim().length < 20 ? t('import.scanned') : t('import.check'),
      })
    }
  }

  const [queue, setQueue] = useState<File[]>([])
  const scroll = useRef<HTMLDivElement>(null)
  function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length) void readNext(files)
  }
  async function readNext([file, ...remaining]: File[]) {
    setQueue(remaining)
    setMergeConfirmedFor(null)
    setMergeWarning(null)
    setSaveError(null)
    setRows([])
    setDraft({ date: getTodayKey() })
    scroll.current?.scrollTo(0, 0)

    setParsing(true)
    setParseMessage(null)

    const pdfBlob = file.slice(0, file.size, 'application/pdf')

    try {
      const { extractTextFromPdf } = await import('../../utils/pdfText')
      const text = await extractTextFromPdf(file)
      applyParsedText(text, t('import.sourcePdf', { name: file.name }), {
        pdfFileName: file.name,
        pdfBlob,
      })
    } catch {
      setRows([])
      setDraft((prev) => ({
        date: getTodayKey(),
        pdfFileName: file.name,
        pdfBlob,
        notes: prev.notes || t('import.sourcePdf', { name: file.name }),
      }))
      setParseMessage({
        type: 'warning',
        text: t('import.attached', { name: file.name }),
      })
    } finally {
      setParsing(false)
    }
  }
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSaveError(null)
    try {
      const clean = rows.map((m) => ({
        name: m.name.trim(),
        ref: m.ref.trim(),
        unit: m.unit.trim(),
        value: m.value.trim(),
      }))
      if (
        !clean.every(valid) ||
        new Set(clean.map(keyFor)).size !== clean.length ||
        (!clean.length && !draft.pdfBlob && !draft.notes?.trim())
      ) {
        setSaveError(
          language === 'fr'
            ? 'Vérifiez les noms, valeurs, unités, références et doublons.'
            : 'Check names, values, units, ranges and duplicates.',
        )
        return
      }
      const saved = withMeasures(draft, clean)
      if (initial?.id !== undefined) {
        const id = initial.id
        await withSaveTimeout(() => db.labResults.update(id, saved))
        onClose()
        return
      }
      const existing = await withSaveTimeout(() => db.labResults.where('date').equals(draft.date).toArray())
      if (existing.length > 0 && mergeConfirmedFor !== draft.date) {
        setMergeConfirmedFor(draft.date)
        setMergeWarning(
          t('import.merge', {
            date: formatDate(draft.date, { day: 'numeric', month: 'long', year: 'numeric' }),
          }),
        )
        return
      }
      if (existing.length > 0) {
        const base = existing[0]
        const definedUpdates = withMeasures(
          {
            ...draft,
            notes: draft.notes?.trim() || base.notes,
            pdfBlob: draft.pdfBlob ?? base.pdfBlob,
            pdfFileName: draft.pdfFileName ?? base.pdfFileName,
          },
          [...measures(base).filter((x) => !clean.some((m) => keyFor(x) === keyFor(m))), ...clean],
        )
        if (base.id !== undefined) {
          const baseId = base.id
          await withSaveTimeout(() => db.labResults.update(baseId, definedUpdates))
        }
      } else {
        await withSaveTimeout(() =>
          db.labResults.add({
            ...saved,
            createdAt: new Date().toISOString(),
          }),
        )
      }
      if (queue.length) await readNext(queue)
      else onClose()
    } catch (err) {
      setSaveError(describeSaveError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-amber-200/60 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-amber-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('import.title')}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('import.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={scroll} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* 3-way mode switcher (lecture automatique PDF / texte : Premium) */}
          {premium && !initial && !queue.length && !parsing && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('pdf')}
                className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'pdf'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('import.modePdf')}
              </button>
              <button
                type="button"
                onClick={() => setMode('text')}
                className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'text'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('import.modeText')}
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'manual'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('import.modeManual')}
              </button>
            </div>
          )}

          {language !== 'fr' && mode !== 'manual' && (
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {t('import.frenchOnly')}
            </p>
          )}

          {mode === 'pdf' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={parsing || saving || !!queue.length}
                className="w-full flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-teal-300 dark:border-teal-700/60 bg-teal-50/50 dark:bg-teal-950/20 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors cursor-pointer"
              >
                {parsing ? (
                  <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
                ) : (
                  <FileUp className="w-7 h-7 text-teal-600 dark:text-teal-400" />
                )}
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {parsing
                      ? t('import.parsing')
                      : draft.pdfFileName
                        ? t('import.loaded', { name: draft.pdfFileName })
                        : t('import.choosePdf')}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {queue.length
                      ? language === 'fr'
                        ? queue.length + ' PDF en attente'
                        : 'Remaining PDFs: ' + queue.length
                      : language === 'fr'
                        ? 'Sélectionnez un ou plusieurs PDF. Vérifiez chaque bilan avant de l’enregistrer.'
                        : 'Choose one or more PDFs. Review each report before saving.'}
                  </p>
                </div>
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,application/pdf"
                onChange={handlePdfUpload}
                className="hidden"
              />
            </div>
          )}

          {mode === 'text' && (
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <ClipboardPaste className="w-3.5 h-3.5 text-teal-600" />
                {t('import.pasteLabel')}
              </label>
              <textarea
                rows={3}
                value={rawText}
                onChange={(e) => {
                  const val = e.target.value
                  setRawText(val)
                  if (val.trim()) applyParsedText(val, t('import.sourceText'))
                  else {
                    setRows([])
                    setDraft({ date: getTodayKey() })
                    setParseMessage(null)
                  }
                }}
                placeholder={t('import.pastePlaceholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          )}

          {initial?.pdfBlob instanceof Blob && !parseMessage && (
            <button
              type="button"
              className="w-full p-3 rounded-xl font-semibold text-sm text-teal-800 bg-teal-50"
              disabled={parsing || saving || !!parseMessage}
              onClick={reread}
            >
              {parsing
                ? t('import.parsing')
                : language === 'fr'
                  ? 'Relire le PDF du bilan'
                  : 'Read attached PDF again'}
            </button>
          )}
          {changes.length > 0 && (
            <ul className="text-xs space-y-1">
              {changes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
          {parseMessage && (
            <div
              className={`flex items-start gap-2 p-3 rounded-2xl border text-xs ${
                parseMessage.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200'
              }`}
            >
              {parseMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              )}
              <span>{parseMessage.text}</span>
            </div>
          )}

          {/* Extracted / Manual form fields */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                {t('import.date')}
              </label>
              <input
                type="date"
                disabled={!!initial}
                value={draft.date}
                onChange={(e) => {
                  setDraft((p) => ({ ...p, date: e.target.value }))
                  setMergeWarning(null)
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                required
              />
            </div>

            {parseMessage && (
              <p className="text-sm font-bold">
                {language === 'fr'
                  ? 'Vérifiez la date, les valeurs, les unités et les références avec le document original. Ajoutez les lignes manquantes.'
                  : 'Check date, values, units and ranges against the original. Add missing results.'}
              </p>
            )}
            <MeasureEditor rows={rows} onChange={setRows} />

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                {t('import.note')}
              </label>
              <input
                type="text"
                value={draft.notes ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                placeholder={t('import.notePlaceholder')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {mergeWarning && (
          <p className="px-5 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-100 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-800/60 shrink-0">
            {mergeWarning}
          </p>
        )}

        {saveError && (
          <div className="px-5 pb-2 shrink-0">
            <SaveError message={saveError} />
          </div>
        )}

        {/* Sticky footer always visible on mobile */}
        <div className="px-5 py-3.5 border-t border-amber-100 dark:border-slate-800 bg-[#FFFCF8] dark:bg-slate-900 flex gap-2.5 shrink-0">
          {queue.length > 0 ? (
            <button
              type="button"
              className="text-sm font-bold"
              disabled={saving || parsing}
              onClick={() => void readNext(queue)}
            >
              {language === 'fr' ? 'Passer ce PDF' : 'Skip PDF'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('common.cancel')}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || parsing}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
          >
            {saving
              ? t('common.saving')
              : queue.length
                ? language === 'fr'
                  ? 'Enregistrer et continuer'
                  : 'Save and continue'
                : t('import.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
