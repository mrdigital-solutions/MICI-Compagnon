import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../../i18n'
import { addDays, formatDate, getTodayKey } from '../../utils/dateUtils'
import { DailyJournalForm } from './DailyJournalSheet'
import { FoodTriggersPanel } from './FoodTriggersPanel'
import { NotesPanel } from './NotesPanel'

type JournalView = 'day' | 'notes' | 'foods'

export function JournalTab() {
  const { t } = useI18n()
  const [dateKey, setDateKey] = useState<string>(getTodayKey())
  const [view, setView] = useState<JournalView>('day')
  const today = getTodayKey()

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
        {(
          [
            { id: 'day', label: t('journal.viewDay') },
            { id: 'notes', label: t('journal.viewNotes') },
            { id: 'foods', label: t('journal.viewFoods') },
          ] as const
        ).map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            className={`py-2 px-1 rounded-xl text-xs sm:text-sm leading-tight font-semibold transition-colors ${
              view === v.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === 'foods' ? (
        <FoodTriggersPanel />
      ) : view === 'notes' ? (
        <NotesPanel
          onOpenDay={(d) => {
            setDateKey(d)
            setView('day')
          }}
        />
      ) : (
      <div className="rounded-3xl bg-[#FFFCF8]/90 dark:bg-slate-900 border border-amber-200/60 dark:border-slate-800 p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDateKey((d) => addDays(d, -1))}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={t('journal.prevDay')}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {dateKey === today ? t('common.today') : t('journal.daily')}
            </p>
            <h2 className="text-sm font-bold capitalize text-slate-900 dark:text-white">
              {formatDate(dateKey)}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setDateKey((d) => addDays(d, 1))}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={t('journal.nextDay')}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <DailyJournalForm dateKey={dateKey} />
      </div>
      )}
    </div>
  )
}
