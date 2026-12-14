import { describe, expect, it } from 'vitest'
import { toDateKey } from '../src/lib/dates.js'
import { RATING, review } from '../src/lib/scheduler.js'

const NOW = new Date(2026, 2, 10, 0, 30)

const rateInARow = (ratings) =>
  ratings.reduce((state, rating) => review(state, rating, NOW), undefined)

describe('review', () => {
  it('spaces successful reviews 1, 6 and then by the ease factor', () => {
    expect(rateInARow([RATING.GOOD]).interval).toBe(1)
    expect(rateInARow([RATING.GOOD, RATING.GOOD]).interval).toBe(6)
    expect(rateInARow([RATING.GOOD, RATING.GOOD, RATING.GOOD]).interval).toBe(15)
  })

  it('starts over after a miss', () => {
    const state = rateInARow([RATING.GOOD, RATING.GOOD, RATING.HARD])
    expect(state).toMatchObject({ repetitions: 0, interval: 1, tag: 'schwer', easeFactor: 2.35 })
  })

  it('keeps the ease factor between 1.3 and 4', () => {
    expect(rateInARow(Array(20).fill(RATING.AGAIN)).easeFactor).toBe(1.3)
    expect(rateInARow(Array(20).fill(RATING.EASY)).easeFactor).toBe(4)
  })

  it('counts days in local time, also shortly after midnight', () => {
    expect(review(undefined, RATING.GOOD, NOW).nextReviewDate).toBe('2026-03-11')
    expect(toDateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('rejects unknown ratings', () => {
    expect(() => review(undefined, 5)).toThrow(RangeError)
  })
})
