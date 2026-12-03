import { describe, expect, it } from 'vitest'
import {
  DONATION_MIN_USE_DAYS,
  DONATION_MOMENT_MIN_USE_DAYS,
  FEEDBACK_DELAY_NEW_USER_DAYS,
  createBubbleState,
  markAnswer,
  markShown,
  pickBubble,
} from './bubbleSchedule'

const DAY = 24 * 60 * 60 * 1000
const T0 = new Date(2026, 11, 3, 10, 0, 0).getTime()

describe('bulle d’avis', () => {
  it('apparaît tout de suite pour une personne qui utilise déjà l’appli', () => {
    const state = createBubbleState(T0, true, false)
    expect(pickBubble(state, T0, 'open')).toBe('feedback')
  })

  it('attend quelques jours pour une nouvelle personne', () => {
    const state = createBubbleState(T0, false, false)
    expect(pickBubble(state, T0, 'open')).toBeNull()
    expect(pickBubble(state, T0 + (FEEDBACK_DELAY_NEW_USER_DAYS - 1) * DAY, 'open')).toBeNull()
    expect(pickBubble(state, T0 + FEEDBACK_DELAY_NEW_USER_DAYS * DAY, 'open')).toBe('feedback')
  })

  it('n’apparaît jamais juste après une action utile, seulement à l’ouverture', () => {
    const state = createBubbleState(T0, true, false)
    expect(pickBubble(state, T0, 'moment')).toBeNull()
  })

  it('ne revient plus après un clic sur « Donner mon avis »', () => {
    let state = markShown(createBubbleState(T0, true, false), 'feedback', T0)
    state = markAnswer(state, 'feedback', 'accepted')
    expect(pickBubble(state, T0 + 100 * DAY, 'open')).not.toBe('feedback')
  })

  it('« Plus tard » : une seule relance, deux semaines après, puis plus rien', () => {
    let state = markShown(createBubbleState(T0, true, false), 'feedback', T0)
    state = markAnswer(state, 'feedback', 'later')
    expect(pickBubble(state, T0 + 13 * DAY, 'open')).not.toBe('feedback')
    expect(pickBubble(state, T0 + 14 * DAY, 'open')).toBe('feedback')
    state = markShown(state, 'feedback', T0 + 14 * DAY)
    expect(pickBubble(state, T0 + 200 * DAY, 'open')).not.toBe('feedback')
  })

  it('ne harcèle pas : fermée sans réponse, elle ne revient pas le lendemain', () => {
    const state = markShown(createBubbleState(T0, true, false), 'feedback', T0)
    expect(pickBubble(state, T0 + 1 * DAY, 'open')).not.toBe('feedback')
  })
})

describe('bulle de don', () => {
  // L'avis a été demandé et la personne y a répondu (sinon sa relance passerait avant le don)
  const afterFeedback = (existingUser: boolean) =>
    markAnswer(
      markShown(createBubbleState(T0, existingUser, false), 'feedback', T0),
      'feedback',
      'accepted',
    )

  it('ne vient jamais avant que l’avis ait été demandé', () => {
    const state = createBubbleState(T0, true, false)
    expect(pickBubble(state, T0 + 30 * DAY, 'moment')).toBeNull()
  })

  it('jamais le même jour que l’avis', () => {
    const state = afterFeedback(true)
    expect(pickBubble(state, T0 + 2 * 60 * 60 * 1000, 'moment')).toBeNull()
    expect(pickBubble(state, T0 + 2 * 60 * 60 * 1000, 'open')).toBeNull()
  })

  it('à l’ouverture : seulement après trois semaines d’usage', () => {
    const state = afterFeedback(false)
    expect(pickBubble(state, T0 + (DONATION_MIN_USE_DAYS - 1) * DAY, 'open')).toBeNull()
    expect(pickBubble(state, T0 + DONATION_MIN_USE_DAYS * DAY, 'open')).toBe('donation')
  })

  it('après une action utile : plus tôt, dès quelques jours d’usage', () => {
    const state = afterFeedback(false)
    expect(pickBubble(state, T0 + (DONATION_MOMENT_MIN_USE_DAYS - 1) * DAY, 'moment')).toBeNull()
    expect(pickBubble(state, T0 + DONATION_MOMENT_MIN_USE_DAYS * DAY, 'moment')).toBe('donation')
  })

  it('respecte « Ne plus afficher » de l’ancienne bulle', () => {
    const state = markShown(createBubbleState(T0, true, true), 'feedback', T0)
    expect(pickBubble(state, T0 + 60 * DAY, 'moment')).toBeNull()
    // À l'ouverture, seule la relance de l'avis peut revenir : jamais le don
    expect(pickBubble(state, T0 + 60 * DAY, 'open')).not.toBe('donation')
  })

  it('« Plus tard » : reproposé une seule fois après deux mois, puis plus jamais', () => {
    let state = afterFeedback(true)
    const first = T0 + 3 * DAY
    expect(pickBubble(state, first, 'moment')).toBe('donation')
    state = markAnswer(markShown(state, 'donation', first), 'donation', 'later')
    expect(pickBubble(state, first + 59 * DAY, 'moment')).toBeNull()
    const second = first + 60 * DAY
    expect(pickBubble(state, second, 'moment')).toBe('donation')
    state = markShown(state, 'donation', second)
    expect(pickBubble(state, second + 365 * DAY, 'moment')).toBeNull()
  })

  it('« Ne plus afficher » est définitif', () => {
    let state = afterFeedback(true)
    const first = T0 + 3 * DAY
    state = markAnswer(markShown(state, 'donation', first), 'donation', 'never')
    expect(pickBubble(state, first + 365 * DAY, 'moment')).toBeNull()
  })

  it('une seule bulle par jour', () => {
    const state = markShown(afterFeedback(true), 'donation', T0 + 3 * DAY)
    expect(pickBubble(state, T0 + 3 * DAY + 1000, 'moment')).toBeNull()
  })
})
