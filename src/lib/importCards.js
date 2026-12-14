// Turns the JSON answer of an AI assistant into cards.
import { ICON_NAMES } from './cardIcons.js'
import { createId as randomId } from './id.js'

/** Removes citation markers such as [cite_start] or [cite: 12, 13]. */
export const stripCitations = (text) =>
  String(text)
    .replace(/\[cite(?:_start|_end)?(?:\s*:\s*[\d,\s]+)?\]/g, '')
    .trim()

/** Returns every top-level {...} block, so several pasted answers work too. */
function findJsonBlocks(text) {
  const blocks = []
  let depth = 0
  let start = 0
  let inString = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (inString) {
      if (char === '\\') i += 1
      else if (char === '"') inString = false
    } else if (char === '"' && depth > 0) {
      inString = true
    } else if (char === '{') {
      if (depth === 0) start = i
      depth += 1
    } else if (char === '}' && depth > 0) {
      depth -= 1
      if (depth === 0) blocks.push(text.slice(start, i + 1))
    }
  }
  return blocks
}

function readRawCards(text) {
  const rawCards = []
  let parseError = null

  for (const block of findJsonBlocks(text)) {
    // The text around the answer may contain braces of its own.
    if (!block.includes('"flashcards"')) continue
    try {
      const { flashcards } = JSON.parse(block)
      if (Array.isArray(flashcards)) rawCards.push(...flashcards)
    } catch (error) {
      parseError = error
    }
  }

  if (parseError) throw new Error(`Ein JSON-Block ist fehlerhaft: ${parseError.message}`)
  if (rawCards.length === 0) throw new Error('Keine Karten unter "flashcards" gefunden.')
  return rawCards
}

const optionalText = (value) => (typeof value === 'string' ? stripCitations(value) : '') || null

const optionalPage = (value) => {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : null
}

/**
 * Parses and validates cards. Cards that already exist (same id or same front)
 * keep their id, so editing a module does not lose learning progress.
 */
export function parseCards(text, { existing = [], createId = randomId } = {}) {
  const knownIds = new Set(existing.map((card) => card.id))
  const idByFront = new Map(existing.map((card) => [card.front, card.id]))
  const usedIds = new Set()

  return readRawCards(text).map((raw, index) => {
    const front = optionalText(raw?.front)
    const back = optionalText(raw?.back)
    if (!front || !back) {
      throw new Error(`Karte ${index + 1} braucht "front" und "back".`)
    }

    let id = knownIds.has(raw.id) ? raw.id : idByFront.get(front)
    if (!id || usedIds.has(id)) id = createId()
    usedIds.add(id)

    const icon = String(raw.icon ?? '').toLowerCase()

    return {
      id,
      front,
      back,
      sourceFile: optionalText(raw.sourceFile),
      sourcePage: optionalPage(raw.sourcePage),
      bulletPoints: raw.bulletPoints === true,
      frontBulletPoints: raw.frontBulletPoints === true,
      icon: ICON_NAMES.includes(icon) ? icon : null,
      imageQuery: optionalText(raw.imageQuery)?.slice(0, 100) ?? null,
      slideTitle: optionalText(raw.slideTitle),
      slideContent: optionalText(raw.slideContent),
    }
  })
}

/** The fields of a stored card that the editor shows and saves again. */
export const editableCard = (card) => ({
  id: card.id,
  front: card.front,
  back: card.back,
  sourceFile: card.sourceFile,
  sourcePage: card.sourcePage,
  bulletPoints: card.bulletPoints,
  frontBulletPoints: card.frontBulletPoints,
  icon: card.icon,
  imageQuery: card.imageQuery,
})

export const cardsToJson = (cards) => JSON.stringify({ flashcards: cards }, null, 2)
