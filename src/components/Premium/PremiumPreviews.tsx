import { CalendarClock, MessageCircleQuestion, NotebookPen } from 'lucide-react'
import { useI18n } from '../../i18n'

/*
 * Exemples affichés floutés derrière les verrous Premium : ils donnent une idée de la
 * fonction sans jamais montrer de vraies données.
 */

const card =
  'rounded-3xl bg-white/85 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 p-4 space-y-3'

/** Courbe d'exemple (CRP qui baisse sous traitement). */
export function LabChartPreview() {
  const points = [38, 31, 24, 26, 15, 11, 8, 6, 7, 4]
  const max = 40
  const w = 320
  const h = 180
  const step = w / (points.length - 1)
  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${i * step},${h - (v / max) * h}`).join(' ')
  return (
    <div className="h-56 w-full p-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map((y) => (
          <line key={y} x1="0" x2={w} y1={h * y} y2={h * y} stroke="#cbd5e1" strokeDasharray="4 4" />
        ))}
        <rect x="0" y={h - (5 / max) * h} width={w} height={(5 / max) * h} fill="#10b981" opacity="0.12" />
        <path d={path} fill="none" stroke="#0d9488" strokeWidth="3" strokeLinejoin="round" />
        {points.map((v, i) => (
          <circle key={i} cx={i * step} cy={h - (v / max) * h} r="4" fill="#0d9488" />
        ))}
      </svg>
    </div>
  )
}

/** Liste d'exemple d'examens et rendez-vous. */
export function AppointmentsPreview() {
  const { language } = useI18n()
  const items =
    language === 'en'
      ? [
          ['Colonoscopy', 'Tue 12 Jan · 8:30', 'Gastroenterology'],
          ['Blood test', 'Mon 18 Jan · 7:45', 'Laboratory'],
          ['MRI', 'Thu 4 Feb · 14:00', 'Imaging centre'],
        ]
      : [
          ['Coloscopie', 'mar. 12 janv. · 8 h 30', 'Gastro-entérologie'],
          ['Prise de sang', 'lun. 18 janv. · 7 h 45', 'Laboratoire'],
          ['IRM', 'jeu. 4 févr. · 14 h', "Centre d'imagerie"],
        ]
  return (
    <div className="space-y-2 p-1">
      {items.map(([title, when, where]) => (
        <div key={title} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
          <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{title}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {when} · {where}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Notes & questions d'exemple. */
export function NotesPreview() {
  const { t, language } = useI18n()
  const questions =
    language === 'en'
      ? ['Can I space out my injections?', 'Should I check my vitamin D?', 'Is the vaccine OK with my treatment?']
      : ['Puis-je espacer les injections ?', 'Faut-il doser ma vitamine D ?', 'Le vaccin est-il compatible avec mon traitement ?']
  const memos =
    language === 'en'
      ? ['Doctor: next calprotectin in 3 months', 'Nurse line: call before 5 pm']
      : ['Médecin : prochaine calprotectine dans 3 mois', "Infirmière : appeler avant 17 h"]
  return (
    <div className="space-y-4">
      <div className={card}>
        <div className="flex items-center gap-2">
          <MessageCircleQuestion className="w-5 h-5 text-teal-600" />
          <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t('notes.questions')}</p>
        </div>
        {questions.map((q) => (
          <div key={q} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60">
            <span className="w-5 h-5 rounded-full border-2 border-teal-500 shrink-0" />
            <p className="text-sm text-slate-800 dark:text-slate-200">{q}</p>
          </div>
        ))}
      </div>
      <div className={card}>
        <div className="flex items-center gap-2">
          <NotebookPen className="w-5 h-5 text-amber-600" />
          <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t('notes.memo')}</p>
        </div>
        {memos.map((m) => (
          <p key={m} className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-900/20 text-sm text-slate-800 dark:text-slate-200">
            {m}
          </p>
        ))}
      </div>
    </div>
  )
}
