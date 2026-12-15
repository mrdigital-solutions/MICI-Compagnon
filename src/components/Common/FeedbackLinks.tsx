import { Mail } from 'lucide-react'
import { APP_VERSION, CONTACT_EMAIL, FEEDBACK_URL } from '../../config/support'
import { useI18n } from '../../i18n'
import { trackEvent } from '../../utils/analytics'
import { isPlayApp } from '../../utils/platform'

interface FeedbackLinksProps {
  /** Pour les compteurs anonymes : d'où vient le clic */
  source: 'bubble' | 'settings'
  onOpen?: () => void
}

/** Donner son avis : par e-mail d'abord (aucun compte nécessaire), sinon sur Messenger. */
export function FeedbackLinks({ source, onOpen }: FeedbackLinksProps) {
  const { t } = useI18n()
  const subject = t('feedback.subject', {
    version: APP_VERSION,
    platform: isPlayApp() ? 'Android' : 'web',
  })

  function handleOpen(channel: 'mail' | 'messenger') {
    trackEvent(`${source}-feedback-${channel}`, `Avis : ${channel}`)
    onOpen?.()
  }

  return (
    <div className="space-y-2 text-center">
      <a
        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`}
        onClick={() => handleOpen('mail')}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-colors"
      >
        <Mail className="w-4 h-4" />
        {t('feedback.mail')}
      </a>
      {/* Adresse visible : utile si aucune appli de messagerie ne s'ouvre */}
      <p className="text-[11px] text-slate-600 dark:text-slate-300 select-text">{CONTACT_EMAIL}</p>
      <a
        href={FEEDBACK_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => handleOpen('messenger')}
        className="inline-block py-1 text-xs font-semibold text-teal-700 dark:text-teal-300 underline"
      >
        {t('feedback.messenger')}
      </a>
    </div>
  )
}
