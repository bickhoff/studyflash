import { describe, expect, it } from 'vitest'
import { buildSession, byCard, chapterTitle, listChapters, nextChapter } from '../src/lib/deck.js'
import { parseCards } from '../src/lib/importCards.js'
import { isSecretKey } from '../src/lib/keys.js'
import { assignPages } from '../src/lib/pageMatcher.js'
import { parseInline, parseRichText } from '../src/lib/richText.js'
import { computeStats } from '../src/lib/stats.js'

const TODAY = '2026-03-10'
const card = (id, sourceFile = null) => ({ id, front: id, back: id, sourceFile })
const state = (cardId, tag, nextReviewDate) => ({ cardId, tag, nextReviewDate })

describe('importing cards', () => {
  const json = (...cards) => JSON.stringify({ flashcards: cards })
  let n
  const createId = () => `new-${(n += 1)}`
  const parse = (text, existing) => {
    n = 0
    return parseCards(text, { existing, createId })
  }

  it('reads several answers with surrounding text and removes citations', () => {
    const text = `Gerne! \`\`\`json
${json({ front: 'A [cite: 1, 2]', back: 'x {y}' })}
\`\`\` und weiter: ${json({ front: 'B', back: '[cite_start]z', sourcePage: '4', icon: 'Book' })}`

    expect(parse(text)).toMatchObject([
      { id: 'new-1', front: 'A', back: 'x {y}', sourcePage: null, icon: null },
      { id: 'new-2', front: 'B', back: 'z', sourcePage: 4, icon: 'book' },
    ])
  })

  it('ignores braces in the text around the answer', () => {
    const text = `Ein Objekt wie {a: 1} als Beispiel.\n${json({ front: 'A', back: 'B' })}`
    expect(parse(text)).toHaveLength(1)
  })

  it('keeps the id of existing cards, found by id or question', () => {
    const existing = [card('1'), card('2')]
    const text = json(
      { id: '1', front: 'changed', back: 'b' },
      { front: '2', back: 'b' },
      { id: '1', front: 'copy', back: 'b' },
    )
    expect(parse(text, existing).map((c) => c.id)).toEqual(['1', '2', 'new-1'])
  })

  it('explains what is wrong', () => {
    expect(() => parse('nothing here')).toThrow('Keine Karten')
    expect(() => parse('{"flashcards": [}')).toThrow('fehlerhaft')
    expect(() => parse(json({ front: 'A' }))).toThrow('Karte 1')
  })
})

describe('finding the page of a card', () => {
  const pages = {
    'a.pdf': [
      { pageNumber: 1, text: 'Agenda der Vorlesung' },
      { pageNumber: 2, text: 'Normalformen vermeiden Redundanz in Tabellen' },
    ],
  }

  it('picks the page with the matching slide text', () => {
    const [found] = assignPages(
      [{ ...card('1', 'a.pdf'), slideTitle: 'Normalformen', slideContent: 'weniger Redundanz' }],
      pages,
    )
    expect(found.sourcePage).toBe(2)
    expect(found).not.toHaveProperty('slideTitle')
  })

  it('leaves cards without slide text untouched', () => {
    const [found] = assignPages([{ ...card('1', 'a.pdf'), sourcePage: 7 }], pages)
    expect(found.sourcePage).toBe(7)
  })
})

describe('building a study session', () => {
  const cards = [card('new', 'a.pdf'), card('easy', 'a.pdf'), card('later', 'b.pdf')]
  const progress = byCard([
    state('easy', 'einfach', '2026-03-01'),
    state('later', 'schwer', '2026-04-01'),
  ])
  const ids = (options) => buildSession(cards, progress, options, TODAY).map((c) => c.id)

  it('asks due cards only, hardest first', () => {
    expect(ids({ mode: 'all' })).toEqual(['new', 'easy'])
    expect(ids({ mode: 'all', includeAll: true })).toEqual(['new', 'later', 'easy'])
  })

  it('limits a mixed session to 20 cards', () => {
    const many = Array.from({ length: 30 }, (_, i) => card(`c${i}`))
    expect(buildSession(many, new Map(), { mode: 'all' }, TODAY)).toHaveLength(20)
  })

  it('filters by chapter and tag', () => {
    expect(ids({ mode: 'chapter', chapter: 'b.pdf' })).toEqual([])
    expect(ids({ mode: 'tag', tag: 'schwer' })).toEqual(['later'])
  })

  it('lists chapters in numeric order with counts', () => {
    const chapters = listChapters(
      [card('1', '10 - C.pdf'), card('2', '2 - B.pdf'), card('3')],
      byCard([state('2', 'mittel', '2026-04-01')]),
      TODAY,
    )
    expect(chapters.map((c) => c.name)).toEqual(['2 - B.pdf', '10 - C.pdf', 'Ohne Kapitel'])
    expect(chapters[0]).toMatchObject({ total: 1, due: 0, learned: 1 })
    expect(nextChapter(chapters, '2 - B.pdf')).toBe('10 - C.pdf')
    expect(nextChapter(chapters, 'Ohne Kapitel')).toBeNull()
    expect(chapterTitle('2 - B.pdf')).toBe('2. B')
  })
})

describe('card text', () => {
  it('splits an introduction from bullet points', () => {
    expect(parseRichText('Intro\n• eins\n- zwei\n  weiter')).toEqual({
      intro: 'Intro',
      bullets: ['eins', 'zwei weiter'],
    })
  })

  it('finds formulas and bold text and leaves markup as text', () => {
    expect(parseInline('a $x^2$ **b** <img src=x>')).toEqual([
      { type: 'text', value: 'a ' },
      { type: 'math', value: 'x^2' },
      { type: 'text', value: ' ' },
      { type: 'bold', value: 'b' },
      { type: 'text', value: ' <img src=x>' },
    ])
  })
})

describe('statistics', () => {
  const now = new Date(2026, 2, 10, 9)
  const day = (date, reviews, correct) => ({ day: date, reviews, correct })

  it('counts streak, accuracy, tags and due cards', () => {
    const stats = computeStats(
      {
        totalCards: 3,
        progress: [state('a', 'mittel', '2026-03-01'), state('b', 'einfach', '2026-03-11')],
        studyDays: [day('2026-03-08', 4, 1), day('2026-03-09', 4, 3), day('2026-01-01', 9, 0)],
      },
      { days: 7, now },
    )

    expect(stats).toMatchObject({
      learnedCards: 2,
      reviewsToday: 0,
      streak: 2,
      accuracy: 50,
      tags: { sehr_schwer: 1, schwer: 0, mittel: 1, einfach: 1 },
    })
    expect(stats.activity).toHaveLength(7)
    expect(stats.forecast.slice(0, 2).map((d) => d.count)).toEqual([1, 1])
  })

  it('has no accuracy without reviews', () => {
    const stats = computeStats({ totalCards: 0, progress: [], studyDays: [] }, { now })
    expect(stats).toMatchObject({ streak: 0, accuracy: null })
  })
})

describe('key check', () => {
  const jwt = (role) => `x.${btoa(JSON.stringify({ role }))}.y`

  it('recognises keys that must stay on the server', () => {
    expect(isSecretKey('sb_secret_abc')).toBe(true)
    expect(isSecretKey(jwt('service_role'))).toBe(true)
    expect(isSecretKey('sb_publishable_abc')).toBe(false)
    expect(isSecretKey(jwt('anon'))).toBe(false)
    expect(isSecretKey(undefined)).toBe(false)
  })
})
