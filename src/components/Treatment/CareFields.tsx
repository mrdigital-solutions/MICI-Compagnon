import { Syringe, Pill, Droplet } from 'lucide-react'
import { useI18n } from '../../i18n'
import { careLabel, routeLabel, type Care, type Route } from '../../utils/care'
type Props = { care: Care; change: (c: Care) => void }
const chip =
  'flex-1 rounded-xl p-2 text-xs font-semibold bg-teal-50 text-teal-900 dark:bg-slate-800 dark:text-teal-100 aria-pressed:bg-teal-700 aria-pressed:text-white dark:aria-pressed:bg-teal-700'
const input =
  'w-full min-w-0 mt-1 p-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm'
export function RoleField({ care, change }: Props) {
  const en = useI18n().language === 'en'
  return (
    <label className="block text-xs font-bold">
      {en ? 'Who is this for?' : 'Pour qui est ce suivi ?'}
      <select
        className={input}
        value={care.role}
        onChange={(e) => change({ ...care, role: e.target.value as Care['role'] })}
      >
        {(['self', 'helper', 'parent'] as const).map((r) => (
          <option key={r} value={r}>
            {careLabel(r, en)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function RouteField({
  care,
  select,
  second,
}: {
  second?: boolean
  care: Care
  select: (r: Route) => void
}) {
  const en = useI18n().language === 'en'
  return (
    <fieldset className="min-w-0">
      <legend className="text-xs font-bold mb-2">
        {second
          ? en
            ? 'Second treatment'
            : 'Deuxième traitement'
          : en
            ? 'How is the main treatment given?'
            : 'Mode d’administration du traitement principal'}
      </legend>
      <div className="flex gap-1">
        {(['injection', 'infusion', 'oral'] as const).map((r, i) => {
          const Icon = [Syringe, Droplet, Pill][i]
          return (
            <button
              key={r}
              type="button"
              className={chip}
              aria-pressed={care.route === r}
              onClick={() => select(r)}
            >
              <Icon size={20} className="mx-auto mb-1" />
              {routeLabel(r, en)}
            </button>
          )
        })}
      </div>
      <p className="text-xs mt-1.5 text-slate-500 dark:text-slate-300">
        {care.route === 'infusion'
          ? en
            ? 'Intravenous infusion · Enter the schedule provided by your care team.'
            : 'Perfusion intraveineuse · Reprenez le calendrier fourni par le service de soins.'
          : care.route === 'injection'
            ? en
              ? 'Subcutaneous pen or syringe'
              : 'Injection sous-cutanée par stylo ou seringue'
            : en
              ? 'Tablets or capsules'
              : 'Comprimés ou gélules'}
      </p>
    </fieldset>
  )
}
export function InfusionFields({
  care,
  change,
  days,
  setDays,
  second,
}: Props & { second?: boolean; days: number; setDays: (d: number) => void }) {
  const en = useI18n().language === 'en'
  return (
    <div className="p-3 rounded-2xl bg-sky-50 dark:bg-slate-800 space-y-3">
      <p className="text-xs font-bold">{en ? 'Repeat every' : 'Intervalle entre les perfusions'}</p>
      <div className="flex gap-1">
        {[4, 6, 8].map((n) => (
          <button
            type="button"
            className={chip}
            key={n}
            aria-pressed={days === n * 7}
            onClick={() => setDays(n * 7)}
          >
            {n} {en ? 'weeks' : 'semaines'}
          </button>
        ))}
      </div>
      <p className="text-xs">
        {en
          ? 'For another interval, change the number of days.'
          : 'Pour un autre intervalle, modifiez le nombre de jours.'}
      </p>
      {(['time', 'facility', 'unit', 'phone'] as const).map((k, i) => (
        <label key={k} className="block text-xs font-semibold">
          {
            (en
              ? ['Appointment time', 'Hospital or centre', 'Department', 'Phone']
              : ['Heure du rendez-vous', 'Hôpital ou centre', 'Service', 'Téléphone'])[i]
          }
          <input
            className={input}
            type={k === 'time' ? 'time' : k === 'phone' ? 'tel' : 'text'}
            maxLength={120}
            value={care[k] ?? ''}
            onChange={(e) => change({ ...care, [k]: e.target.value })}
          />
        </label>
      ))}
      {!second && (
        <label className="flex gap-2 text-xs items-center">
          <input
            type="checkbox"
            checked={!!care.week}
            onChange={(e) => change({ ...care, week: e.target.checked })}
          />
          {en ? 'Remind me 7 days before' : 'Rappel 7 jours avant'}
        </label>
      )}
    </div>
  )
}
