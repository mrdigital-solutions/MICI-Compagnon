import { Plus, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { vocabulary, valid, status, stateText, type Measure } from '../../utils/observations'
export const tones = {
  in: 'bg-emerald-100 text-emerald-900',
  low: 'bg-blue-100 text-blue-900',
  high: 'bg-rose-100 text-rose-900',
  unknown: 'bg-slate-100 text-slate-600',
}
export function Badge({ row }: { row: Measure }) {
  return (
    <span className={'inline-block px-2 py-1 text-[11px] font-bold rounded-lg ' + tones[status(row)]}>
      {stateText(row)}
    </span>
  )
}
export function MeasureEditor({ rows, onChange }: { rows: Measure[]; onChange: (v: Measure[]) => void }) {
  const en = useI18n().language === 'en'
  return (
    <div className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
      <p className="leading-relaxed">
        {en
          ? 'Check the date, results, units and ranges against the original. Enter a range such as 4 – 10 or < 5. Leave blank if unknown.'
          : 'Vérifiez la date, les valeurs, les unités et les références sur le document original. Exemple de référence : 4 – 10 ou < 5. Laissez vide si inconnue.'}
      </p>
      <datalist id="marker-names">
        {vocabulary.flatMap((v) => v.map((n) => <option key={n} value={n} />))}
      </datalist>
      {rows.map((row, i) => (
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-3 space-y-2" key={i}>
          <div className="flex items-center justify-between">
            <b>
              {en ? 'Test' : 'Analyse'} {i + 1}
            </b>
            {valid(row) && <Badge row={row} />}
            <button
              type="button"
              className="p-1"
              aria-label={(en ? 'Remove ' : 'Retirer ') + (row.name || i + 1)}
              onClick={() => onChange(rows.filter((_, k) => k !== i))}
            >
              <X size={17} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['name', 'value', 'unit', 'ref'] as const).map((field, j) => (
              <label className="min-w-0" key={field}>
                {
                  (en
                    ? ['Name', 'Value', 'Unit', 'Lab range']
                    : ['Nom', 'Résultat', 'Unité', 'Réf. du labo'])[j]
                }
                <input
                  className="mt-1 w-full text-sm p-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900"
                  list={field === 'name' ? 'marker-names' : undefined}
                  value={row[field]}
                  placeholder={['Ex. CRP', '2,5', 'mg/L', '< 5'][j]}
                  maxLength={field === 'name' ? 100 : 48}
                  required={field !== 'ref'}
                  onChange={(e) =>
                    onChange(rows.map((m, k) => (i === k ? { ...m, [field]: e.target.value } : m)))
                  }
                />
              </label>
            ))}
          </div>
          {row.value && row.name && row.unit && !valid(row) && (
            <p className="text-rose-600">
              {en ? 'Check the number and range.' : 'Vérifiez le nombre et les bornes de référence.'}
            </p>
          )}
        </div>
      ))}
      <button
        type="button"
        className="flex w-full justify-center gap-1 items-center px-3 py-3 bg-teal-50 border border-teal-200 text-teal-800 font-bold rounded-xl"
        onClick={() => onChange([...rows, { name: '', value: '', unit: '', ref: '' }])}
      >
        <Plus size={16} />
        {en ? 'Add a test' : 'Ajouter une analyse'}
      </button>
    </div>
  )
}
