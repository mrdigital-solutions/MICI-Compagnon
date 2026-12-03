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
  const blockedRef = useRef(blocked)
  const wasBlockedRef = useRef(blocked)

  useEffect(() => {
    blockedRef.current = blocked
    if (blocked) wasBlockedRef.current = true
  }, [blocked])

  useEffect(() => {
    if (loaded) ensureBubbleState(existingUser)
  }, [loaded, existingUser])

  const tryShow = useCallback((trigger: BubbleTrigger) => {
    if (shownThisSession || blockedRef.current || wasBlockedRef.current) return
    const state = loadBubbleState()
    if (!state) return
    const now = Date.now()
    const kind = pickBubble(state, now, trigger)
    if (!kind) return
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
