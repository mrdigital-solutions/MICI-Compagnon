import { Info, Salad } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '../../db/database'
import { useI18n } from '../../i18n'
import { displayFood } from '../../i18n/dataLabels'
import { analyzeFoodTriggers, type FoodTriggerAnalysis, type TriggerLevel } from '../../utils/foodTriggers'
import { usePremium } from '../../utils/premium'
import { RichText } from '../Common/RichText'
import { PremiumLock } from '../Premium/PremiumLock'

const LEVEL_STYLES: Record<TriggerLevel, { badge: string; bar: string }> = {
  likely: { badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300', bar: 'bg-rose-500' },
  possible: { badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300', bar: 'bg-amber-500' },
  none: { badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', bar: 'bg-emerald-500' },
  few: { badge: 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400', bar: 'bg-slate-400' },
}

/** Exemple affiché flouté derrière le verrou Premium (jamais les vraies données). */
const DEMO_ANALYSIS: FoodTriggerAnalysis = {
  pairs: 64,
  baseline: 0.22,
  foods: [
    { food: 'Lactose / Lait', occurrences: 14, difficultNext: 8, rate: 0.57, level: 'likely' },
    { food: 'Épicé', occurrences: 9, difficultNext: 4, rate: 0.44, level: 'possible' },
    { food: 'Café', occurrences: 21, difficultNext: 7, rate: 0.33, level: 'possible' },
    { food: 'Gras / Frit', occurrences: 11, difficultNext: 3, rate: 0.27, level: 'none' },
  ],
}

/** Aliments déclencheurs (Premium). */
export function FoodTriggersPanel() {
  const premium = usePremium()
  if (!premium) {
    return <PremiumLock feature="foodTriggers" preview={<FoodTriggersView analysis={DEMO_ANALYSIS} />} />
  }
  return <FoodTriggersContent />
}

function FoodTriggersContent() {
  const entries = useLiveQuery(() => db.dailyEntries.toArray(), [])
  const analysis = useMemo(() => analyzeFoodTriggers(entries ?? []), [entries])
  return <FoodTriggersView analysis={analysis} />
}

function FoodTriggersView({ analysis }: { analysis: FoodTriggerAnalysis }) {
  const { language, t, tn } = useI18n()
  void language // libellés traduits au rendu

  const pct = (x: number) => Math.round(x * 100)

  return (
    <div className="rounded-3xl bg-white/85 dark:bg-slate-900/90 border border-white/90 dark:border-slate-800 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Salad className="w-5 h-5" />
        </div>
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('foods.title')}</h2>
      </div>

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <RichText text={t('foods.intro')} />
      </p>

      {analysis.foods.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">{t('foods.empty')}</p>
      ) : (
        <>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t('foods.baseline', { percent: pct(analysis.baseline), count: analysis.pairs })}
          </p>
          <ul className="space-y-2">
            {analysis.foods.map((f) => {
              const style = LEVEL_STYLES[f.level]
              return (
                <li
                  key={f.food}
                  className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{displayFood(f.food)}</span>
                    <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${style.badge}`}>
                      {t(`foods.level.${f.level}`)}
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                    <div className={`h-full ${style.bar}`} style={{ width: `${pct(f.rate)}%` }} />
                    {/* Repère : moyenne de tous les lendemains */}
                    <div
                      className="absolute top-0 h-full w-0.5 bg-slate-700 dark:bg-slate-200"
                      style={{ left: `${pct(analysis.baseline)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {tn('foods.stats', f.occurrences, { percent: pct(f.rate) })}
                  </p>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        {t('foods.disclaimer')}
      </p>
    </div>
  )
}
