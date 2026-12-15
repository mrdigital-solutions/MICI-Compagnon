import {
  CalendarClock,
  Check,
  Crown,
  FileDown,
  FileUp,
  History,
  Loader2,
  NotebookPen,
  Salad,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useI18n, type TranslationKey } from '../../i18n'
import {
  FREE_HISTORY_DAYS,
  buyPremium,
  closePaywall,
  fetchOffers,
  manageSubscription,
  redeemReviewCode,
  refreshPremium,
  usePaywall,
  usePremium,
  useTrialDaysLeft,
  yearlySavingPercent,
  type PremiumFeature,
  type PremiumOffer,
} from '../../utils/premium'
import { webLicense, webPremiumEnabled } from '../../utils/webPremium'
import { formatDate, toDateKey } from '../../utils/dateUtils'
import { WebRestore } from './WebRestore'

const FEATURES: { id: PremiumFeature; icon: LucideIcon }[] = [
  { id: 'labImport', icon: FileUp },
  { id: 'labCharts', icon: TrendingUp },
  { id: 'reportPdf', icon: FileDown },
  { id: 'history', icon: History },
  { id: 'foodTriggers', icon: Salad },
  { id: 'appointments', icon: CalendarClock },
  { id: 'notes', icon: NotebookPen },
]

type Status =
  | { kind: 'idle' }
  | { kind: 'buying' }
  | { kind: 'message'; key: TranslationKey; tone: 'ok' | 'warn' }

/** Fenêtre Premium : fonctions, offres (Google Play ou Stripe), restauration et gestion de l'abonnement. */
export function PremiumSheet() {
  const feature = usePaywall()
  if (!feature) return null
  return <PremiumSheetContent highlight={feature === 'settings' ? undefined : feature} />
}

function PremiumSheetContent({ highlight }: { highlight?: PremiumFeature }) {
  const { t, tn } = useI18n()
  const trialDays = useTrialDaysLeft()
  // Pendant l'essai gratuit, tout est ouvert mais rien n'est encore payé : les offres restent visibles
  const premium = usePremium() && trialDays === 0
  const web = webPremiumEnabled()
  const license = web && premium ? webLicense() : null
  const [offers, setOffers] = useState<PremiumOffer[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [selected, setSelected] = useState<string>('yearly')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [attempt, setAttempt] = useState(0)
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')

  useEffect(() => {
    if (premium) return
    let cancelled = false
    fetchOffers()
      .then((list) => {
        if (cancelled) return
        setOffers(list)
        setLoadFailed(list.length === 0)
        if (list.length && !list.some((o) => o.plan === 'yearly')) setSelected(list[0].plan)
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [premium, attempt])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePaywall()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const offer = offers?.find((o) => o.plan === selected)
  const saving = offers ? yearlySavingPercent(offers) : 0

  async function handleBuy() {
    if (!offer) return
    setStatus({ kind: 'buying' })
    try {
      const result = await buyPremium(offer.plan)
      if (result.premium) setStatus({ kind: 'message', key: 'premium.thanks', tone: 'ok' })
      else if (result.pending) setStatus({ kind: 'message', key: 'premium.pending', tone: 'warn' })
      else if (result.cancelled) setStatus({ kind: 'idle' })
      else setStatus({ kind: 'message', key: 'premium.error', tone: 'warn' })
    } catch {
      setStatus({ kind: 'message', key: 'premium.error', tone: 'warn' })
    }
  }

  async function handleManage() {
    setStatus({ kind: 'buying' })
    try {
      await manageSubscription()
      setStatus({ kind: 'idle' })
    } catch {
      setStatus({ kind: 'message', key: 'premium.web.manageError', tone: 'warn' })
    }
  }

  async function handleRestore() {
    setStatus({ kind: 'buying' })
    try {
      const ok = await refreshPremium()
      setStatus({ kind: 'message', key: ok ? 'premium.restored' : 'premium.notFound', tone: ok ? 'ok' : 'warn' })
    } catch {
      setStatus({ kind: 'message', key: 'premium.unavailable', tone: 'warn' })
    }
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault()
    const ok = await redeemReviewCode(code).catch(() => false)
    setStatus({ kind: 'message', key: ok ? 'premium.codeOk' : 'premium.codeBad', tone: ok ? 'ok' : 'warn' })
    if (ok) setCodeOpen(false)
  }

  const ctaLabel = !offer
    ? t('premium.cta')
    : offer.plan === 'lifetime'
      ? t('premium.ctaLifetime')
      : offer.trialDays > 0
        ? t('premium.ctaTrial', { days: offer.trialDays })
        : t('premium.cta')

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-title"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#FFFDF9] to-[#F3F8F6] dark:from-slate-900 dark:to-slate-950 border border-white/80 dark:border-slate-800 shadow-2xl">
        <div className="relative px-5 pt-6 pb-4 text-center">
          <button
            type="button"
            onClick={closePaywall}
            aria-label={t('common.close')}
            className="absolute right-3 top-3 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/30">
            <Crown className="w-6 h-6" />
          </div>
          <h2 id="premium-title" className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
            {t('premium.title')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('premium.subtitle')}</p>
        </div>

        {trialDays > 0 && (
          <p
            role="status"
            className="mx-5 mb-3 p-2.5 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold text-center"
          >
            {tn('trial.sheetBanner', trialDays)}
          </p>
        )}

        <ul className="px-5 space-y-2">
          {FEATURES.map(({ id, icon: Icon }) => (
            <li
              key={id}
              className={`flex items-start gap-3 p-2.5 rounded-2xl border ${
                id === highlight
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/70 dark:border-amber-700/50'
                  : 'bg-white/70 dark:bg-slate-900/60 border-white/90 dark:border-slate-800'
              }`}
            >
              <div className="p-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {t(`premium.feature.${id}`)}
                </p>
                <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {t(`premium.feature.${id}.desc`, { days: FREE_HISTORY_DAYS })}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="px-5 pt-4 pb-5 space-y-3">
          {premium ? (
            <>
              <p className="flex items-center justify-center gap-2 p-3 rounded-2xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-sm font-semibold text-center">
                <Check className="w-4 h-4 shrink-0" />
                {t('premium.active')}
              </p>
              {license && (
                <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                  {license.until === null
                    ? t('premium.web.lifetime')
                    : t(license.renews ? 'premium.web.renewsOn' : 'premium.web.endsOn', {
                        date: formatDate(toDateKey(new Date(license.until)), {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        }),
                      })}
                </p>
              )}
              {/* Achat à vie sur le web : rien à gérer ni à résilier */}
              {license?.until !== null && (
                <button
                  type="button"
                  onClick={() => void handleManage()}
                  disabled={status.kind === 'buying'}
                  className="w-full py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold"
                >
                  {t(web ? 'premium.web.manage' : 'premium.manage')}
                </button>
              )}
            </>
          ) : offers === null && !loadFailed ? (
            <p className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('premium.loading')}
            </p>
          ) : loadFailed ? (
            <div className="text-center space-y-2 py-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('premium.unavailable')}</p>
              <button
                type="button"
                onClick={() => {
                  setLoadFailed(false)
                  setOffers(null)
                  setAttempt((n) => n + 1)
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t('premium.retry')}
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2" role="radiogroup">
                {offers!.map((o) => {
                  const isSelected = o.plan === selected
                  const priceKey = ['monthly', 'yearly', 'lifetime'].includes(o.plan)
                    ? (`premium.price.${o.plan}` as TranslationKey)
                    : undefined
                  return (
                    <button
                      key={o.plan}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelected(o.plan)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border-2 text-left transition-all ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/80 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          {priceKey ? t(`premium.plan.${o.plan as 'monthly' | 'yearly' | 'lifetime'}`) : o.plan}
                          {o.plan === 'yearly' && saving > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950">
                              {t('premium.saving', { percent: saving })}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {priceKey ? t(priceKey, { price: o.price }) : o.price}
                        </p>
                      </div>
                      {o.trialDays > 0 && (
                        <span className="shrink-0 text-[10px] font-semibold px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          {t('premium.trial', { days: o.trialDays })}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                disabled={!offer || status.kind === 'buying'}
                onClick={() => void handleBuy()}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-teal-600/25"
              >
                {status.kind === 'buying' && <Loader2 className="w-4 h-4 animate-spin" />}
                {ctaLabel}
              </button>
              <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400 text-center">
                {t(web ? (selected === 'lifetime' ? 'premium.web.legalLifetime' : 'premium.web.legal') : 'premium.legal')}
                {web && (
                  <>
                    {' '}
                    {t('premium.web.consent')}{' '}
                    <a
                      href={t('premium.web.termsUrl')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {t('premium.web.terms')}
                    </a>
                  </>
                )}
              </p>
            </>
          )}

          {status.kind === 'message' && (
            <p
              role="status"
              className={`p-2.5 rounded-xl text-xs font-semibold text-center ${
                status.tone === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              }`}
            >
              {t(status.key)}
            </p>
          )}

          {!premium && !web && (
            <button
              type="button"
              onClick={() => void handleRestore()}
              disabled={status.kind === 'buying'}
              className="w-full py-2 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              {t('premium.restore')}
            </button>
          )}

          {!premium &&
            !web &&
            (codeOpen ? (
              <form onSubmit={(e) => void handleCode(e)} className="flex gap-2">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t('premium.codePlaceholder')}
                  autoCapitalize="characters"
                  autoComplete="off"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold"
                >
                  {t('premium.codeApply')}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCodeOpen(true)}
                className="w-full text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:underline"
              >
                {t('premium.haveCode')}
              </button>
            ))}

          {!premium && web && <WebRestore />}

          <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 text-center border-t border-slate-200/70 dark:border-slate-800 pt-3">
            {t('premium.free')}
          </p>
        </div>
      </div>
    </div>
  )
}
