import { addDays, toDateKey } from './dates.js'

const FORECAST_DAYS = 14

/** Consecutive study days. A day without reviews yet does not break the streak. */
function currentStreak(studied, now) {
  let day = studied.has(toDateKey(now)) ? now : addDays(now, -1)
  let streak = 0
  while (studied.has(toDateKey(day))) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

const share = (part, whole) => (whole ? Math.round((part / whole) * 100) : null)
const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)

/** studyDays: [{ day, reviews, correct }]. days: length of the activity range. */
export function computeStats({ totalCards, progress, studyDays }, { days = 7, now = new Date() } = {}) {
  const byDay = new Map(studyDays.map((entry) => [entry.day, entry]))
  const today = toDateKey(now)

  const tags = { sehr_schwer: 0, schwer: 0, mittel: 0, einfach: 0 }
  for (const entry of progress) tags[entry.tag] += 1
  // Cards without progress have never been rated and count as very hard.
  tags.sehr_schwer += Math.max(0, totalCards - progress.length)

  const activity = Array.from({ length: days }, (_, i) => {
    const date = toDateKey(addDays(now, i - days + 1))
    const { reviews = 0, correct = 0 } = byDay.get(date) ?? {}
    return { date, reviews, correct, accuracy: share(correct, reviews) }
  })

  const forecast = Array.from({ length: FORECAST_DAYS }, (_, i) => {
    const date = toDateKey(addDays(now, i))
    // Overdue cards are counted as due today.
    const count = progress.filter((entry) =>
      i === 0 ? entry.nextReviewDate <= today : entry.nextReviewDate === date,
    ).length
    return { date, count }
  })

  return {
    totalCards,
    learnedCards: progress.length,
    reviewsToday: byDay.get(today)?.reviews ?? 0,
    streak: currentStreak(new Set(byDay.keys()), now),
    accuracy: share(sum(activity, 'correct'), sum(activity, 'reviews')),
    tags,
    activity,
    forecast,
  }
}
