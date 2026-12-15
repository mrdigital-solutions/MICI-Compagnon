import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useI18n, type TranslationKey } from '../../i18n'
import { refreshPremium } from '../../utils/premium'
import { redeemWebCode, requestWebCode } from '../../utils/webPremium'

const SEND_ERRORS: Record<'wait' | 'email' | 'error', TranslationKey> = {
  wait: 'premium.web.wait',
  email: 'premium.web.badEmail',
  error: 'premium.unavailable',
}

/** « J'ai déjà payé » : retrouve l'achat sur un autre appareil avec l'e-mail de paiement et un code. */
export function WebRestore() {
  const { t, language } = useI18n()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)

  async function handleOpen() {
    setBusy(true)
    // Paiement fait à l'instant sur cet appareil : pas besoin de code
    const found = await refreshPremium().catch(() => false)
    setBusy(false)
    if (!found) setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    if (!sent) {
      const result = await requestWebCode(email, language)
      if (result === 'sent') setSent(true)
      else setError(SEND_ERRORS[result])
    } else {
      try {
        if (await redeemWebCode(email, code)) await refreshPremium()
        else setError('premium.web.badCode')
      } catch {
        setError('premium.unavailable')
      }
    }
    setBusy(false)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => void handleOpen()}
        disabled={busy}
        className="w-full py-2 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
      >
        {t('premium.web.restore')}
      </button>
    )
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 space-y-2"
    >
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {sent ? t('premium.web.codeSent', { email: email.trim() }) : t('premium.web.restoreText')}
      </p>
      <div className="flex gap-2">
        {/* text-base : sous 16 px, l'iPhone zoome sur la page */}
        <input
          key={sent ? 'code' : 'email'}
          type={sent ? 'text' : 'email'}
          inputMode={sent ? 'numeric' : 'email'}
          autoComplete={sent ? 'one-time-code' : 'email'}
          required
          autoFocus
          value={sent ? code : email}
          onChange={(e) => (sent ? setCode(e.target.value) : setEmail(e.target.value))}
          placeholder={t(sent ? 'premium.codePlaceholder' : 'premium.web.emailPlaceholder')}
          aria-label={t(sent ? 'premium.codePlaceholder' : 'premium.web.emailPlaceholder')}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 disabled:opacity-60 text-white text-xs font-semibold"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {t(sent ? 'premium.codeApply' : 'premium.web.sendCode')}
        </button>
      </div>
      {sent && (
        <button
          type="button"
          onClick={() => {
            setSent(false)
            setCode('')
            setError(null)
          }}
          className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline"
        >
          {t('premium.web.changeEmail')}
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-amber-800 dark:text-amber-300">
          {t(error)}
        </p>
      )}
    </form>
  )
}
