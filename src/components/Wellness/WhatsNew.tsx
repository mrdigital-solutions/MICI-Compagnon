import { Droplet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Bubbles, ChartNoAxesCombined, ChartSpline, HeartPulse, MapPin, Sparkles, X } from 'lucide-react'
import { highlights, HIGHLIGHTS_ID } from '../../config/releaseHighlights'
import { useI18n } from '../../i18n'
import { db } from '../../db/database'
import { describeSaveError, withSaveTimeout } from '../../db/dbHealth'
import { HealthProfile } from '../HealthProfile'
import { cleanProfiles, type Profile } from '../../utils/profile'
const icons = [Droplet, ChartSpline, HeartPulse, MapPin, Bubbles, ChartNoAxesCombined]
const colors = [
  'bg-sky-100 text-sky-800',
  'bg-rose-100 text-rose-800',
  'bg-teal-100 text-teal-800',
  'bg-orange-100 text-orange-800',
  'bg-violet-100 text-violet-800',
  'bg-sky-100 text-sky-800',
]
export function WhatsNew({
  profiles,
  onExplore,
  onClose,
}: {
  profiles?: Profile[]
  onExplore: () => void
  onClose: () => void
}) {
  const { language, t } = useI18n()
  const en = language === 'en'
  const [edit, setEdit] = useState(false)
  const [ids, change] = useState(() => cleanProfiles(profiles))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function finish(action: 'close' | 'save' | 'explore') {
    if (busy) return
    setBusy(true)
    try {
      await withSaveTimeout(() =>
        db.settings.update('default', {
          seenHighlights: HIGHLIGHTS_ID,
          ...(action === 'save' ? { profiles: ids } : {}),
        }),
      )
    } catch (err) {
      if (action === 'save') {
        setError(describeSaveError(err))
        setBusy(false)
        return
      }
    }
    if (action === 'explore') onExplore()
    onClose()
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        void finish('close')
      }}
      aria-labelledby="release-title"
      className="fixed m-auto w-[calc(100%-2rem)] max-w-sm max-h-[90dvh] rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-5 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300">
        <Sparkles size={20} />
        <span className="text-xs font-bold tracking-wide">MICI Compagnon</span>
        <button
          aria-label={t('common.close')}
          className="ml-auto rounded-full p-2 bg-teal-50 dark:bg-slate-800"
          disabled={busy}
          onClick={() => finish('close')}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="release-title" className="mt-2 mb-4 text-xl font-extrabold">
        {edit
          ? en
            ? 'Personalise my journal'
            : 'Personnaliser mon journal'
          : en
            ? 'What’s new?'
            : 'Quoi de neuf ?'}
      </h2>
      {edit ? (
        <HealthProfile ids={ids} change={change} expanded />
      ) : (
        <div className="space-y-4">
          {highlights[language].map(([label, body], i) => {
            const Icon = icons[i] ?? Sparkles
            return (
              <div className="flex gap-3" key={label}>
                <div className={'p-2.5 rounded-2xl self-start ' + (colors[i] ?? colors[0])}>
                  <Icon size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm">{label}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="mt-5 grid gap-2 text-sm font-bold">
        <button
          disabled={busy}
          className="rounded-2xl py-3 bg-teal-700 text-white"
          onClick={() => {
            if (edit) void finish('save')
            else {
              setEdit(true)
              dialog.current?.scrollTo(0, 0)
            }
          }}
        >
          {edit
            ? en
              ? 'Save my profile'
              : 'Enregistrer mon profil'
            : en
              ? 'Personalise my journal'
              : 'Personnaliser mon journal'}
        </button>
        {!edit && (
          <button
            disabled={busy}
            className="rounded-2xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200 py-3"
            onClick={() => finish('explore')}
          >
            {en ? 'Explore My space' : 'Découvrir Ma bulle'}
          </button>
        )}
        <button
          disabled={busy}
          className="py-2 text-slate-600 dark:text-slate-300"
          onClick={() => (edit ? setEdit(false) : finish('close'))}
        >
          {edit ? (en ? 'Back' : 'Retour') : en ? 'Got it' : 'J’ai compris'}
        </button>
      </div>
    </dialog>
  )
}
