// Grouping and ordering of cards. Progress is passed as Map<cardId, progress>.
import { TAGS } from './scheduler.js'

const NO_CHAPTER = 'Ohne Kapitel'
export const MIXED_SESSION_SIZE = 20

export const chapterOf = (card) => card.sourceFile?.replace(/\s+/g, ' ').trim() || NO_CHAPTER

export function chapterTitle(chapter) {
  const name = chapter.replace(/\.pdf$/i, '')
  const numbered = name.match(/^(\d+)\s*-\s*(.+)$/)
  return numbered ? `${numbered[1]}. ${numbered[2]}` : name
}

export const byCard = (progressList) => new Map(progressList.map((p) => [p.cardId, p]))

export const tagOf = (card, progress) => progress.get(card.id)?.tag ?? 'sehr_schwer'

export function isDue(card, progress, today) {
  const state = progress.get(card.id)
  return !state || state.nextReviewDate <= today
}

export function listChapters(cards, progress, today) {
  const chapters = new Map()
  for (const card of cards) {
    const name = chapterOf(card)
    const chapter = chapters.get(name) ?? { name, total: 0, due: 0, learned: 0 }
    chapter.total += 1
    if (isDue(card, progress, today)) chapter.due += 1
    if (progress.has(card.id)) chapter.learned += 1
    chapters.set(name, chapter)
  }
  return [...chapters.values()].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }))
}

/**
 * Picks and orders the cards of a study session.
 * mode "all": up to 20 due cards. "chapter": due cards of one chapter.
 * "tag": every card with that tag. includeAll ignores due dates.
 */
export function buildSession(cards, progress, { mode, chapter, tag, includeAll = false }, today) {
  let pool = cards
  if (mode === 'chapter') pool = pool.filter((card) => chapterOf(card) === chapter)
  if (mode === 'tag') pool = pool.filter((card) => tagOf(card, progress) === tag)
  else if (!includeAll) pool = pool.filter((card) => isDue(card, progress, today))

  const priority = (card) => TAGS[tagOf(card, progress)].priority
  const dueDate = (card) => progress.get(card.id)?.nextReviewDate ?? today
  const ordered = [...pool].sort(
    (a, b) => priority(b) - priority(a) || dueDate(a).localeCompare(dueDate(b)),
  )

  return mode === 'all' ? ordered.slice(0, MIXED_SESSION_SIZE) : ordered
}

export function nextChapter(chapters, current) {
  const index = chapters.findIndex((chapter) => chapter.name === current)
  return index >= 0 ? (chapters[index + 1]?.name ?? null) : null
}
