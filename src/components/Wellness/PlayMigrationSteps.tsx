import { ExternalLink } from 'lucide-react'
import { CONTACT_EMAIL } from '../../config/support'
import { useI18n } from '../../i18n'
import { trackEvent } from '../../utils/analytics'
import { PLAY_STORE_URL } from '../../utils/platform'
import { detectInstallMethod } from '../../utils/pwaInstall'
import { BackupButton } from '../Common/BackupButton'
import { RichText } from '../Common/RichText'

interface PlayMigrationStepsProps {
  /** Pour les compteurs anonymes : d'où vient le clic */
  source: 'bubble' | 'end'
  /** Aucune donnée sur cet appareil : seule l'installation est proposée */
  installOnly?: boolean
}

/** Transfert vers l'appli Google Play : sauvegarder ici, installer, restaurer. */
export function PlayMigrationSteps({ source, installOnly = false }: PlayMigrationStepsProps) {
  const { t } = useI18n()

  const install = (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent(`${source}-play-click`, 'Google Play : clic')}
      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-colors"
    >
      {t('playBubble.install')}
      <ExternalLink className="w-3 h-3" />
    </a>
  )

  if (installOnly) return install

  return (
    <>
      {/* Navigateur de Facebook / Instagram : il peut bloquer les téléchargements, et n'a pas les données de Chrome */}
      {detectInstallMethod() === 'in-app' && (
        <p className="text-xs leading-relaxed rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 px-3 py-2">
          <RichText text={t('playBubble.inApp')} />
        </p>
      )}

      <ol className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <li className="space-y-1.5">
          <p>
            <span className="font-bold">1.</span> {t('playBubble.step1')}
          </p>
          <BackupButton
            onSaved={() => trackEvent(`${source}-play-backup`, 'Google Play : sauvegarde')}
          />
        </li>
        <li className="space-y-1.5">
          <p>
            <span className="font-bold">2.</span> {t('playBubble.step2')}
          </p>
          {install}
        </li>
        <li>
          <span className="font-bold">3.</span> <RichText text={t('playBubble.step3')} />
        </li>
      </ol>
    </>
  )
}

/** Rappel aux donateurs Ko-fi et adresse de contact. */
export function PlayMigrationDonors() {
  const { t } = useI18n()
  return (
    <p className="text-[11px] leading-relaxed rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200 px-3 py-2">
      <RichText text={t('playBubble.donors')} />{' '}
      <a href={`mailto:${CONTACT_EMAIL}`} className="block mt-0.5 font-semibold underline">
        {CONTACT_EMAIL}
      </a>
    </p>
  )
}
