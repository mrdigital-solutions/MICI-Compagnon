import { LANGUAGES, setLanguage, useI18n, type Language } from '../../i18n'
import { Flag } from './Flag'

interface LanguageButtonsProps {
  value: Language
  onChange: (language: Language) => void
  label: string
}

/** Boutons drapeau + nom de la langue, chaque nom écrit dans sa propre langue. */
export function LanguageButtons({ value, onChange, label }: LanguageButtonsProps) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2">
      {LANGUAGES.map(({ id, name }) => {
        const active = value === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-all ${
              active
                ? 'border-teal-500 bg-teal-500/10 dark:bg-teal-500/15 ring-1 ring-teal-500 text-slate-900 dark:text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Flag language={id} className="w-6 h-4" />
            <span lang={id}>{name}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Choix de la langue de l'application (effet immédiat, mémorisé). */
export function LanguageSwitcher() {
  const { language, t } = useI18n()
  return <LanguageButtons value={language} onChange={setLanguage} label={t('language.label')} />
}
