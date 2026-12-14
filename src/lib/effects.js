// Visual feedback after rating a card.
import confetti from 'canvas-confetti'
import { RATING } from './scheduler.js'

const CONFETTI = {
  [RATING.GOOD]: { particleCount: 40, spread: 60, colors: ['#3b82f6', '#93c5fd'] },
  [RATING.EASY]: { particleCount: 90, spread: 80, colors: ['#10b981', '#a7f3d0'] },
}

export function celebrate(rating) {
  const options = CONFETTI[rating]
  if (options) confetti({ ...options, origin: { y: 0.7 }, disableForReducedMotion: true })
}

export const flashClass = (rating) =>
  ({
    [RATING.AGAIN]: 'card-flash-again',
    [RATING.HARD]: 'card-flash-hard',
    [RATING.GOOD]: 'card-flash-good',
    [RATING.EASY]: 'card-flash-easy',
  })[rating] ?? ''
