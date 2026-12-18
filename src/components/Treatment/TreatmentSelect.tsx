import { TREATMENT_PRESETS, type TreatmentPreset } from '../../config/support'
import { useI18n } from '../../i18n'
import { displayTreatment } from '../../i18n/dataLabels'

const CUSTOM_VALUE = '__custom__'
const NONE_VALUE = ''

export interface TreatmentSelection {
  /** Nom du traitement ('' si « Aucun ») */
  name: string
  /** Vrai si l'utilisateur saisit librement le nom */
  isCustom: boolean
  /** Traitement de la liste choisi (pour reprendre son cycle par défaut) */
  preset?: TreatmentPreset
}

interface TreatmentSelectProps {
  route?: import('../../utils/care').Route
  id?: string
  value: string
  isCustom: boolean
  onChange: (selection: TreatmentSelection) => void
  /** Ajoute l'option « Aucun » (2e traitement optionnel) */
  allowNone?: boolean
  customPlaceholder?: string
  /** Rend la saisie libre obligatoire quand elle est affichée */
  required?: boolean
}

/**
 * Choix du traitement : liste déroulante des traitements courants (avec leur cycle)
 * et option « Autre traitement » qui ouvre une saisie libre.
 * Partagé entre la première ouverture et les Paramètres pour rester identique.
 */
export function TreatmentSelect({
  route,
  id,
  value,
  isCustom,
  onChange,
  allowNone = false,
  customPlaceholder,
  required = false,
}: TreatmentSelectProps) {
  const { t, tn, language } = useI18n()
  const selectValue = isCustom ? CUSTOM_VALUE : value

  function handleSelect(val: string) {
    if (val === NONE_VALUE) {
      onChange({ name: '', isCustom: false })
    } else if (val === CUSTOM_VALUE) {
      // Garde le nom courant comme point de départ de la saisie libre
      onChange({ name: displayTreatment(value), isCustom: true })
    } else {
      onChange({
        name: val,
        isCustom: false,
        preset: TREATMENT_PRESETS.find((p) => p.name === val),
      })
    }
  }

  return (
    <>
      <select
        id={id}
        required={required && !allowNone}
        value={selectValue}
        onChange={(e) => handleSelect(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
      >
        {!allowNone && !selectValue && (
          <option value="" disabled>
            {language === 'fr' ? 'Choisir mon traitement' : 'Select my treatment'}
          </option>
        )}
        {allowNone && <option value={NONE_VALUE}>{t('treatment.none')}</option>}
        {TREATMENT_PRESETS.filter(
          (p) =>
            !route ||
            p.name === value ||
            (route === 'infusion'
              ? p.isInfusion
              : route === 'oral'
                ? p.isOral
                : !p.isOral && !p.isInfusion),
        ).map((p) => (
          <option key={p.name} value={p.name}>
            {route === 'infusion'
              ? displayTreatment(p.name)
              : tn('treatment.optionWithCycle', p.cycleDays, { name: displayTreatment(p.name) })}
          </option>
        ))}
        <option value={CUSTOM_VALUE}>{t('treatment.other')}</option>
      </select>
      {isCustom && (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange({ name: e.target.value, isCustom: true })}
          placeholder={customPlaceholder ?? t('treatment.customPlaceholder')}
          aria-label={t('treatment.nameLabel')}
          required={required}
          className="mt-2 w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
        />
      )}
    </>
  )
}
