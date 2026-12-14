// Spaced repetition based on SM-2, reduced to four answer buttons.
import { addDays, toDateKey } from './dates.js'

export const RATING = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 }

export const TAGS = {
  sehr_schwer: { label: 'Sehr schwer', priority: 4, color: '#f87171' },
  schwer: { label: 'Schwer', priority: 3, color: '#fb923c' },
  mittel: { label: 'Mittel', priority: 2, color: '#60a5fa' },
  einfach: { label: 'Einfach', priority: 1, color: '#34d399' },
}

const RULES = {
  [RATING.AGAIN]: { tag: 'sehr_schwer', easeDelta: -0.2, passed: false },
  [RATING.HARD]: { tag: 'schwer', easeDelta: -0.15, passed: false },
  [RATING.GOOD]: { tag: 'mittel', easeDelta: 0, passed: true },
  [RATING.EASY]: { tag: 'einfach', easeDelta: 0.15, passed: true },
}

const DEFAULT_EASE = 2.5
const MIN_EASE = 1.3
const MAX_EASE = 4

/** Returns the new learning state of a card after it was rated. */
export function review(previous, rating, now = new Date()) {
  const rule = RULES[rating]
  if (!rule) throw new RangeError(`Unknown rating: ${rating}`)

  const { repetitions = 0, easeFactor = DEFAULT_EASE, interval = 0 } = previous ?? {}

  // Intervals grow 1 day, 6 days, then by the ease factor. A miss starts over.
  let nextInterval = 1
  if (rule.passed && repetitions === 1) nextInterval = 6
  if (rule.passed && repetitions > 1) nextInterval = Math.round(interval * easeFactor)

  const ease = Math.round((easeFactor + rule.easeDelta) * 100) / 100

  return {
    repetitions: rule.passed ? repetitions + 1 : 0,
    easeFactor: Math.min(MAX_EASE, Math.max(MIN_EASE, ease)),
    interval: nextInterval,
    nextReviewDate: toDateKey(addDays(now, nextInterval)),
    lastReviewed: now.toISOString(),
    tag: rule.tag,
  }
}
