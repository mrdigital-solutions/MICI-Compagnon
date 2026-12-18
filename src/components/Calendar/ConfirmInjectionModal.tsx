import { Syringe, Droplet, Pill, X } from 'lucide-react'
import { useState } from 'react'
import { getAllowedSites, getNextRecommendedSite, getPairedSite, markInjectionDone } from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { useI18n } from '../../i18n'
import { displayTreatment } from '../../i18n/dataLabels'
import { SaveError } from '../Common/SaveError'
import {
  INJECTION_SITES,
  type InjectionRecord,
  type InjectionSite,
  type InjectionZonePreference,
} from '../../types'
import { signalUsefulMoment } from '../../utils/bubbleSchedule'
import { getTodayKey } from '../../utils/dateUtils'
import { isOralTreatment } from '../../utils/treatment'
import { InjectionSiteSelector } from './InjectionSiteSelector'

interface ConfirmInjectionModalProps {
  injection: InjectionRecord
  route?: import('../../utils/care').Route
  treatmentName: string
  lastSite?: InjectionSite
  zonePreference?: InjectionZonePreference
  /** 2 : la dose se fait avec 2 stylos, un de chaque côté d'une même zone */
  pensPerDose?: 1 | 2
  onClose: () => void
}

export function ConfirmInjectionModal({
  injection,
  route,
  treatmentName,
  lastSite,
  zonePreference,
  pensPerDose,
  onClose,
}: ConfirmInjectionModalProps) {
  const { t } = useI18n()
  const oral = route ? route !== 'injection' : isOralTreatment(treatmentName)
  const RouteIcon = route === 'infusion' ? Droplet : route === 'oral' ? Pill : Syringe
  const pair = !oral && pensPerDose === 2
  // Le site prévu est gardé seulement s'il fait partie des zones choisies
  const plannedSiteAllowed =
    injection.site !== undefined && getAllowedSites(zonePreference).some((s) => s.id === injection.site)
  const recommendedSite =
    plannedSiteAllowed && injection.site
      ? injection.site
      : getNextRecommendedSite(lastSite, zonePreference, pair)
  // Avec 2 stylos : une paire par zone (cuisses / ventre), repérée par son côté gauche
  const pairZones = INJECTION_SITES.filter(
    (s) => s.side === 'Gauche' && getAllowedSites(zonePreference).some((a) => a.zone === s.zone),
  )
  const [site, setSite] = useState<InjectionSite>(recommendedSite)
  const [actualDate, setActualDate] = useState<string>(getTodayKey())
  const [notes, setNotes] = useState<string>('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!injection.id) return
    setSaving(true)
    setSaveError(null)
    try {
      await withSaveTimeout(() =>
        markInjectionDone({
          injectionId: injection.id!,
          site: oral ? undefined : site,
          site2: pair ? getPairedSite(site) : undefined,
          actualDate,
          notes,
        }),
      )
      signalUsefulMoment()
      onClose()
    } catch (err) {
      setSaveError(describeSaveError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <RouteIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {route === 'infusion'
                  ? t('confirm.title.infusion')
                  : oral
                    ? t('confirm.title.oral')
                    : t('confirm.title.injection')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{displayTreatment(treatmentName)}</p>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {route === 'infusion'
                ? t('confirm.date.infusion')
                : oral
                  ? t('confirm.date.oral')
                  : t('confirm.date.injection')}
            </label>
            <input
              type="date"
              value={actualDate}
              onChange={(e) => setActualDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white"
              required
            />
          </div>

          {!oral && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                {t('confirm.site')}
              </label>
              {pair ? (
                <>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup">
                    {pairZones.map((s) => {
                      const selected = INJECTION_SITES.find((x) => x.id === site)?.zone === s.zone
                      const recommended =
                        INJECTION_SITES.find((x) => x.id === recommendedSite)?.zone === s.zone
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setSite(s.id)}
                          className={`py-2.5 px-2 rounded-xl border-2 text-xs font-semibold transition-all ${
                            selected
                              ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {t(s.zone === 'Cuisse' ? 'site.pair.cuisse' : 'site.pair.ventre')}
                          {recommended && (
                            <span className="block text-[10px] font-bold text-teal-600 dark:text-teal-400">
                              {t('confirm.recommended')}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t('confirm.pairHint')}
                  </p>
                </>
              ) : (
                <InjectionSiteSelector value={site} recommendedSite={recommendedSite} onChange={setSite} />
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {t('confirm.note')}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={oral ? 'Notes' : t('confirm.notePlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <SaveError message={saveError} />

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {saving ? t('confirm.submitting') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
