import { HelpCircle, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../../i18n'
import { PLAY_STORE_URL, webDevice } from '../../utils/platform'
import { detectInstallMethod } from '../../utils/pwaInstall'
import { RichText } from './RichText'

function Section({
  title,
  highlight,
  children,
}: {
  title: string
  highlight: boolean
  children: React.ReactNode
}) {
  const { t } = useI18n()
  return (
    <div
      className={`rounded-2xl p-3.5 border ${
        highlight
          ? 'border-teal-300 bg-teal-50/70 dark:border-teal-700 dark:bg-teal-950/30'
          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60'
      }`}
    >
      <p className="text-sm font-bold text-slate-900 dark:text-white">
        {title}
        {highlight && (
          <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
            {t('install.yourPhone')}
          </span>
        )}
      </p>
      <div className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        {children}
      </div>
    </div>
  )
}

/**
 * Bouton « Comment installer l'application ? » qui ouvre une bulle avec toute la marche
 * à suivre (Facebook / Instagram, Android, iPhone). La partie qui correspond au téléphone
 * utilisé est mise en avant.
 */
export function InstallHelp() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const method = detectInstallMethod()

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/70 transition-colors"
      >
        <HelpCircle className="w-4 h-4" />
        {t('install.help')}
      </button>

      {open &&
        // Rendu au niveau de la page pour passer au-dessus des Paramètres et des bulles
        createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-help-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
              <h2 id="install-help-title" className="text-base font-bold text-slate-900 dark:text-white">
                {t('install.helpTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('common.close')}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pb-5 space-y-3 overflow-y-auto">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t('install.helpIntro')}
              </p>

              <Section title={t('install.helpInAppTitle')} highlight={method === 'in-app'}>
                <RichText text={t('install.helpInApp')} />
              </Section>

              <Section title="🤖 Android" highlight={webDevice() === 'android'}>
                {t('install.helpAndroid')}{' '}
                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-teal-700 dark:text-teal-300 underline"
                >
                  {t('playBubble.install')}
                </a>
              </Section>

              <Section title="🍏 iPhone (Safari)" highlight={method === 'ios'}>
                <ol className="list-decimal pl-4 space-y-0.5">
                  <li><RichText text={t('install.helpIos1')} /></li>
                  <li><RichText text={t('install.helpIos2')} /></li>
                  <li><RichText text={t('install.helpIos3')} /></li>
                </ol>
              </Section>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('install.helpData')}
              </p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
