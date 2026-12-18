import { useI18n } from '../../i18n'
import { readCare, type Care } from '../../utils/care'
import { RouteField, InfusionFields } from './CareFields'
import { TreatmentSelect } from './TreatmentSelect'

export interface SecondaryTreatmentValue {
  care?: Care
  name: string
  isCustom: boolean
  cycleDays: number
  nextDate: string
}

interface SecondaryTreatmentFieldsProps {
  id: string
  value: SecondaryTreatmentValue
  onChange: (value: SecondaryTreatmentValue) => void
}

export function SecondaryRoute({
  value,
  onChange,
}: {
  value: SecondaryTreatmentValue
  onChange: (v: SecondaryTreatmentValue) => void
}) {
  const en = useI18n().language === 'en'
  const reset = { name: '', isCustom: false, nextDate: '', cycleDays: 0 }
  return (
    <div className="rounded-2xl border border-teal-200 p-3 space-y-2">
      {value.care && (
        <RouteField
          second
          care={value.care}
          select={(route) => {
            if (route !== value.care?.route) onChange({ ...reset, care: readCare({ route }, '') })
          }}
        />
      )}
      <button
        className="text-sm font-bold text-teal-800 dark:text-teal-200 w-full py-1"
        type="button"
        onClick={() =>
          onChange(value.care ? reset : { ...reset, care: readCare({ route: 'injection' }, '') })
        }
      >
        {value.care
          ? en
            ? 'Remove second treatment'
            : 'Retirer le deuxième traitement'
          : en
            ? '+ Add a second treatment'
            : '+ Ajouter un deuxième traitement'}
      </button>
    </div>
  )
}
/** Vrai si un 2e traitement est choisi (ou en cours de saisie libre). */
function hasSecondaryTreatment(value: SecondaryTreatmentValue): boolean {
  return Boolean(value.name.trim()) || value.isCustom
}

/**
 * 2e traitement optionnel (combothérapie, ex. biothérapie + Méthotrexate / Imurel) :
 * choix du traitement, puis son cycle et sa prochaine prise.
 * Partagé entre la première ouverture et les Paramètres.
 */
export function SecondaryTreatmentFields({ id, value, onChange }: SecondaryTreatmentFieldsProps) {
  const { t, language } = useI18n()
  const iv = value.care?.route === 'infusion'
  return (
    <div className="border-t pt-3 space-y-2">
      <SecondaryRoute value={value} onChange={onChange} />
      {value.care && (
        <>
          <label
            htmlFor={id}
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
          >
            {t('treatment.second')}
          </label>
          <TreatmentSelect
            id={id}
            value={value.name}
            isCustom={value.isCustom}
            required
            route={value.care.route}
            customPlaceholder={t('treatment.secondPlaceholder')}
            onChange={({ name, isCustom, preset }) => {
              onChange({
                ...value,
                name,
                isCustom,
                cycleDays: preset && !iv ? preset.cycleDays : value.cycleDays,
              })
            }}
          />
          {iv && (
            <InfusionFields
              second
              care={value.care}
              days={value.cycleDays}
              change={(care) => onChange({ ...value, care })}
              setDays={(cycleDays) => onChange({ ...value, cycleDays })}
            />
          )}
          {hasSecondaryTreatment(value) && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor={`${id}-cycle`}
                  className="block text-[11px] font-semibold text-slate-500 mb-1"
                >
                  {t('treatment.secondCycle')}
                </label>
                <input
                  id={`${id}-cycle`}
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={value.cycleDays || ''}
                  onChange={(e) => onChange({ ...value, cycleDays: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                />
              </div>
              <div>
                <label htmlFor={`${id}-next`} className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {iv
                    ? language === 'fr'
                      ? 'Prochaine perfusion'
                      : 'Next infusion'
                    : t('treatment.nextDose')}
                </label>
                <input
                  id={`${id}-next`}
                  type="date"
                  required
                  value={value.nextDate}
                  onChange={(e) => onChange({ ...value, nextDate: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
