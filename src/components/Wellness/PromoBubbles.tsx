import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ensureBubbleState,
  loadBubbleState,
  markAnswer,
  markShown,
  pickBubble,
  saveBubbleState,
  subscribeUsefulMoment,
  type BubbleAnswer,
  type BubbleKind,
  type BubbleTrigger,
} from '../../utils/bubbleSchedule'
import { trackEvent } from '../../utils/analytics'
import {
  readSnoozedDay,
  shouldShowUpdate,
  snoozeUpdate,
  useAppUpdate,
  type UpdateStatus,
} from '../../utils/appUpdate'
import { getTodayKey } from '../../utils/dateUtils'
import { isIosHomeDue, snoozeIosHome, type IosHomeAnswer } from '../../utils/iosHome'
import { donationsAllowed, webDevice } from '../../utils/platform'
import {
  loadPlayMigrationState,
  markPlayMigrationAnswer,
  markPlayMigrationShown,
  markWebContinuesSeen,
  savePlayMigrationState,
  shouldShowPlayMigration,
  wasWebContinuesSeen,
  type PlayMigrationAnswer,
} from '../../utils/playMigration'
import { openPaywall, premiumEnabled } from '../../utils/premium'
import { webPremiumEnabled } from '../../utils/webPremium'
import { detectInstallMethod } from '../../utils/pwaInstall'
import {
  currentTrialNotice,
  markTrialNoticeSeen,
  type TrialNotice,
} from '../../utils/trialNotices'
import { IosHomeBubble } from './IosHomeBubble'
import { PlayMigrationBubble } from './PlayMigrationBubble'
import { TrialBubble } from './TrialBubble'
import { UpdateBubble } from './UpdateBubble'
import { WebContinuesBubble } from './WebContinuesBubble'
import { FeedbackBubble } from './FeedbackBubble'
import { SupportBetaBubble } from './SupportBetaBubble'

/** Laisse l'appli s'afficher avant de proposer quoi que ce soit */
const OPEN_DELAY_MS = 2500
/** Laisse la fenêtre de l'action (injection notée…) se refermer avant la bulle */
const MOMENT_DELAY_MS = 1200

/** Une seule bulle par ouverture de l'appli, même si plusieurs seraient possibles. */
let shownThisSession = false

interface PromoBubblesProps {
  /** Réglages chargés (permet de savoir si la personne utilisait déjà l'appli) */
  loaded: boolean
  existingUser: boolean
  /** Configuration terminée : pas de bulle pendant la première ouverture */
  ready: boolean
  /** La fenêtre « aujourd'hui » est affichée : elle passe avant, pas de bulle pour cette session */
  blocked: boolean
}

/**
 * Choisit s'il faut montrer la bulle d'avis ou la bulle de soutien, selon le planning
 * (voir utils/bubbleSchedule.ts), et ne montre jamais les deux à la fois.
 */
export function PromoBubbles({ loaded, existingUser, ready, blocked }: PromoBubblesProps) {
  const [bubble, setBubble] = useState<{ kind: BubbleKind; variant: BubbleTrigger } | null>(null)
  const [playBubble, setPlayBubble] = useState(false)
  const [trialNotice, setTrialNotice] = useState<TrialNotice | null>(null)
  const [continuesBubble, setContinuesBubble] = useState<'apple' | 'computer' | null>(null)
  const [iosHome, setIosHome] = useState(false)
  const update = useAppUpdate()
  const [closedUpdate, setClosedUpdate] = useState<UpdateStatus | null>(null)
  const blockedRef = useRef(blocked)
  const wasBlockedRef = useRef(blocked)
  /** Utilisait-elle déjà l'appli à cette ouverture ? (fixé une fois, avant la fin de la configuration) */
  const existingAtStart = useRef<boolean | null>(null)
  const [welcomeExisting, setWelcomeExisting] = useState(false)

  useEffect(() => {
    blockedRef.current = blocked
    if (blocked) wasBlockedRef.current = true
  }, [blocked])

  useEffect(() => {
    if (!loaded) return
    existingAtStart.current ??= existingUser
    ensureBubbleState(existingUser)
    // Nouvelle personne : « rien ne change » ne la concerne pas (ni personne quand Premium arrive)
    if (!existingUser || webPremiumEnabled()) markWebContinuesSeen()
  }, [loaded, existingUser])

  const tryShow = useCallback((trigger: BubbleTrigger) => {
    if (shownThisSession || blockedRef.current) return
    const now = Date.now()
    // Appli Google Play, ou Premium web : les messages de l'essai gratuit (bienvenue, fin proche, fin) passent avant
    if (trigger === 'open' && premiumEnabled()) {
      const notice = currentTrialNotice(now)
      if (notice) {
        shownThisSession = true
        markTrialNoticeSeen(notice)
        trackEvent(`trial-${notice}-shown`, `Essai gratuit : ${notice}`)
        setWelcomeExisting(webPremiumEnabled() && existingAtStart.current === true)
        setTrialNotice(notice)
        return
      }
    }
    const device = webDevice()
    // Version web sur Android : le passage à Google Play remplace toutes les autres bulles. Il attend
    // seulement que la fenêtre « aujourd'hui » soit fermée, même dès la première ouverture.
    if (device === 'android') {
      if (trigger !== 'open') return
      const playState = loadPlayMigrationState()
      if (shouldShowPlayMigration(playState, now)) {
        shownThisSession = true
        savePlayMigrationState(markPlayMigrationShown(playState, now))
        trackEvent('bubble-play-shown', 'Bulle Google Play : affichée')
        setPlayBubble(true)
      }
      return
    }
    // iPhone dans Safari (pas encore sur l'écran d'accueil) : dit aussi que rien ne s'arrête ici
    if (trigger === 'open' && detectInstallMethod() === 'ios' && isIosHomeDue(now)) {
      shownThisSession = true
      markWebContinuesSeen()
      snoozeIosHome('later', now)
      trackEvent('ios-home-shown', 'iPhone, écran d’accueil : affichée')
      setIosHome(true)
      return
    }
    if (trigger === 'open' && device && !wasWebContinuesSeen()) {
      shownThisSession = true
      markWebContinuesSeen()
      setContinuesBubble(device)
      return
    }
    if (wasBlockedRef.current) return
    const state = loadBubbleState()
    if (!state) return
    const kind = pickBubble(state, now, trigger)
    if (!kind || (kind === 'donation' && !donationsAllowed())) return
    shownThisSession = true
    saveBubbleState(markShown(state, kind, now))
    trackEvent(
      kind === 'feedback' ? 'bubble-feedback-shown' : 'bubble-support-shown',
      kind === 'feedback' ? 'Bulle avis : affichée' : 'Bulle soutien : affichée',
    )
    setBubble({ kind, variant: trigger })
  }, [])

  useEffect(() => {
    if (!loaded || !ready) return
    const timer = window.setTimeout(() => tryShow('open'), OPEN_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [loaded, ready, tryShow])

  // Fenêtre « aujourd'hui » refermée : la bulle Google Play peut s'afficher à son tour
  useEffect(() => {
    if (!loaded || !ready || blocked || !wasBlockedRef.current) return
    const timer = window.setTimeout(() => tryShow('open'), MOMENT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [loaded, ready, blocked, tryShow])

  useEffect(() => {
    if (!loaded || !ready) return
    return subscribeUsefulMoment(() => {
      window.setTimeout(() => tryShow('moment'), MOMENT_DELAY_MS)
    })
  }, [loaded, ready, tryShow])

  function handleAnswer(kind: BubbleKind, answer: BubbleAnswer) {
    const state = loadBubbleState()
    if (state) saveBubbleState(markAnswer(state, kind, answer))
    setBubble(null)
  }

  function handlePlayAnswer(answer: PlayMigrationAnswer) {
    savePlayMigrationState(markPlayMigrationAnswer(loadPlayMigrationState(), answer, Date.now()))
    setPlayBubble(false)
  }

  function handleIosHomeAnswer(answer: IosHomeAnswer) {
    snoozeIosHome(answer, Date.now())
    trackEvent(`ios-home-${answer}`, `iPhone, écran d’accueil : ${answer}`)
    setIosHome(false)
  }

  if (trialNotice) {
    return (
      <TrialBubble
        notice={trialNotice}
        existing={welcomeExisting}
        onClose={() => setTrialNotice(null)}
        onPremium={() => {
          setTrialNotice(null)
          openPaywall('settings')
        }}
      />
    )
  }
  if (playBubble) return <PlayMigrationBubble onAnswer={handlePlayAnswer} />
  if (iosHome) return <IosHomeBubble onAnswer={handleIosHomeAnswer} />
  if (continuesBubble) {
    return <WebContinuesBubble device={continuesBubble} onClose={() => setContinuesBubble(null)} />
  }
  // Mise à jour Google Play : dès qu'elle est connue, à l'ouverture ou pendant l'utilisation
  const updateVisible =
    ready &&
    !blocked &&
    shouldShowUpdate({
      status: update.status,
      snoozedDay: readSnoozedDay(),
      today: getTodayKey(),
      closedStatus: closedUpdate,
    })
  if (updateVisible) {
    return (
      <UpdateBubble
        update={update}
        onStart={() => {
          snoozeUpdate(getTodayKey())
          setClosedUpdate(update.status)
        }}
        onClose={() => {
          if (update.status === 'available') snoozeUpdate(getTodayKey())
          setClosedUpdate(update.status)
        }}
      />
    )
  }
  if (!bubble) return null
  if (bubble.kind === 'feedback') {
    return <FeedbackBubble onAnswer={(answer) => handleAnswer('feedback', answer)} />
  }
  return (
    <SupportBetaBubble
      variant={bubble.variant}
      onAnswer={(answer) => handleAnswer('donation', answer)}
    />
  )
}
