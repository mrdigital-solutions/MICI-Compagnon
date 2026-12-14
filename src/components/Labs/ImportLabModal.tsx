import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { db } from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { useI18n } from '../../i18n'
import { SaveError } from '../Common/SaveError'
import { usePremium } from '../../utils/premium'
import type { PatientSex } from '../../types'
import { formatDate, getTodayKey } from '../../utils/dateUtils'
import {
  LAB_MARKERS,
  formatRefText,
  getMarkerRange,
  parseLabText,
  type LabMarkerKey,
  type ParsedLabDraft,
} from '../../utils/labParser'

const SEX_PROMPT_DISMISSED_KEY = 'mici_sex_prompt_dismissed'

interface ImportLabModalProps {
  initialMode?: 'import' | 'manual'
  onClose: () => void
}

export function ImportLabModal({ initialMode = 'import', onClose }: ImportLabModalProps) {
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
  const settings = useLiveQuery(() => db.settings.get('default'), [])
  const patientSex = settings?.patientSex
  const [sexPromptDismissed, setSexPromptDismissed] = useState(() => {
    try {
      return localStorage.getItem(SEX_PROMPT_DISMISSED_KEY) === '1'
    } catch {
      return false
    }
  })
  // Demandé au premier bilan seulement, tant que le sexe n'est pas renseigné
  const showSexPrompt = Boolean(settings) && !patientSex && !sexPromptDismissed

  async function handleChooseSex(sex: PatientSex) {
    try {
      await withSaveTimeout(() => db.settings.update('default', { patientSex: sex }))
    } catch (err) {
      setSaveError(describeSaveError(err))
    }
  }

  function handleSkipSex() {
    setSexPromptDismissed(true)
    try {
      localStorage.setItem(SEX_PROMPT_DISMISSED_KEY, '1')
    } catch {
      // Stockage indisponible : la question réapparaîtra au prochain bilan
    }
  }

  const [draft, setDraft] = useState<ParsedLabDraft>(() => ({
    date: getTodayKey(),
    notes: '',
  }))

  function applyParsedText(text: string, sourceLabel: string, extra?: Partial<ParsedLabDraft>) {
    const parsed = parseLabText(text)
    const foundCount = LAB_MARKERS.filter((m) => parsed[m.key] !== undefined).length
    setDraft((prev) => ({
      ...prev,
      ...parsed,
      ...extra,
      notes: [prev.notes || sourceLabel, parsed.notes].filter(Boolean).join(' · '),
    }))
    if (foundCount > 0) {
      setParseMessage({
        type: 'success',
        text: tn('import.found', foundCount),
      })
    } else {
      setParseMessage({
        type: 'warning',
        text:
          text.trim().length < 20
            ? t('import.scanned')
            : t('import.check'),
      })
    }
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setParsing(true)
    setParseMessage(null)

    const pdfBlob = new Blob([await file.arrayBuffer()], {
      type: file.type || 'application/pdf',
    })

    try {
      const { extractTextFromPdf } = await import('../../utils/pdfText')
      const text = await extractTextFromPdf(file)
      applyParsedText(text, t('import.sourcePdf', { name: file.name }), {
        pdfFileName: file.name,
        pdfBlob,
      })
    } catch {
      setDraft((prev) => ({
        ...prev,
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

  function updateField(key: LabMarkerKey, rawValue: string) {
    const normalized = rawValue.replace(',', '.')
    const num = normalized === '' ? undefined : parseFloat(normalized)
    setDraft((prev) => ({
      ...prev,
      [key]: num !== undefined && Number.isFinite(num) ? num : undefined,
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSaveError(null)
    try {
      const existing = await withSaveTimeout(() =>
        db.labResults.where('date').equals(draft.date).toArray(),
      )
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
        const definedUpdates: Partial<ParsedLabDraft> = {}
        for (const marker of LAB_MARKERS) {
          if (draft[marker.key] !== undefined) {
            definedUpdates[marker.key] = draft[marker.key]
          }
        }
        if (draft.notes?.trim()) definedUpdates.notes = draft.notes.trim()
        if (draft.pdfFileName) definedUpdates.pdfFileName = draft.pdfFileName
        if (draft.pdfBlob) definedUpdates.pdfBlob = draft.pdfBlob

        if (base.id !== undefined) {
          const baseId = base.id
          await withSaveTimeout(() => db.labResults.update(baseId, definedUpdates))
        }
      } else {
        await withSaveTimeout(() =>
          db.labResults.add({
            ...draft,
            createdAt: new Date().toISOString(),
          }),
        )
      }
      onClose()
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
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {t('import.title')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('import.subtitle')}
              </p>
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

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* 3-way mode switcher (lecture automatique PDF / texte : Premium) */}
          {premium && (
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
                disabled={parsing}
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
                    {t('import.choosePdfHelp')}
                  </p>
                </div>
              </button>
              <input
                ref={fileRef}
                type="file"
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
                }}
                placeholder={t('import.pastePlaceholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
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

          {showSexPrompt && (
            <div className="p-3 rounded-2xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/30 space-y-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {t('import.sexPrompt')}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t('import.sexHelp')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleChooseSex('F')}
                  className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {t('settings.female')}
                </button>
                <button
                  type="button"
                  onClick={() => handleChooseSex('M')}
                  className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {t('settings.male')}
                </button>
                <button
                  type="button"
                  onClick={handleSkipSex}
                  className="py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  {t('import.sexSkip')}
                </button>
              </div>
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
                value={draft.date}
                onChange={(e) => {
                  setDraft((p) => ({ ...p, date: e.target.value }))
                  setMergeWarning(null)
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {LAB_MARKERS.map((marker) => {
                const hasVal = draft[marker.key] !== undefined
                return (
                  <div
                    key={marker.key}
                    className={`p-2.5 rounded-2xl border transition-colors ${
                      hasVal
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700/60'
                        : 'bg-white dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {t(`lab.${marker.key}.short`)}
                      </label>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {marker.unit} ({formatRefText(getMarkerRange(marker, patientSex).refText)})
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      value={draft[marker.key] ?? ''}
                      onChange={(e) => updateField(marker.key, e.target.value)}
                      placeholder="—"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                )
              })}
            </div>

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
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={saving || parsing}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
          >
            {saving ? t('common.saving') : t('import.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
