import { useEffect, useLayoutEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import { initLanguage, useI18n } from '../../i18n'
import { trackEvent } from '../../utils/analytics'
import { DbHealthBanner } from '../Common/DbHealthBanner'
import { RichText } from '../Common/RichText'
import { PlayMigrationDonors, PlayMigrationSteps } from './PlayMigrationSteps'

/**
 * Écran de fin de la version web sur Android. L'appli n'est plus utilisable ici, mais les
 * données restent sur le téléphone et peuvent toujours être sauvegardées.
 */
export function WebEndedScreen() {
  const { t } = useI18n()
  const info = useLiveQuery(async () => {
    const [settings, injections, days, labs] = await Promise.all([
      db.settings.get('default'),
      db.injections.count(),
      db.dailyEntries.count(),
      db.labResults.count(),
    ])
    return {
      settings,
      empty: !settings?.onboardingCompleted && injections + days + labs === 0,
    }
  }, [])

  useLayoutEffect(() => {
    if (!info) return
    initLanguage(Boolean(info.settings?.onboardingCompleted))
    document.documentElement.classList.toggle('dark', info.settings?.theme === 'dark')
  }, [info])

  useEffect(() => trackEvent('end-play-shown', 'Fin de la version web : affichée'), [])

  // En cas de doute (lecture impossible), la sauvegarde reste proposée
  const empty = info?.empty ?? false

  return (
    <div className="min-h-screen flex p-4">
      <DbHealthBanner />
      <main className="w-full max-w-md m-auto rounded-3xl bg-[#FFFCF8] dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800/50 p-5 shadow-[0_12px_36px_rgba(13,148,136,0.16)] space-y-4">
        <div className="text-center space-y-2">
          <img src="./logo-round.png" alt="" className="w-16 h-16 rounded-full shadow-sm mx-auto" />
          <h1 className="text-lg font-extrabold leading-snug text-teal-950 dark:text-teal-200">
            {t('webEnded.title')}
          </h1>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <RichText text={t(empty ? 'webEnded.textNew' : 'webEnded.text')} />
          </p>
        </div>
        <PlayMigrationSteps source="end" installOnly={empty} />
        <PlayMigrationDonors />
      </main>
    </div>
  )
}
