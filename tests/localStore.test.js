import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoContent, seedDemo } from '../src/data/demoContent.js'
import { createLocalStore } from '../src/data/localStore.js'
import { extractTextFromSlides } from './helpers.js'

let store
let counter = 0

beforeEach(() => {
  counter += 1
  store = createLocalStore({ name: `test-${counter}` })
})

describe('demo content', () => {
  it('creates one module with cards, PDFs and example history', async () => {
    await seedDemo(store, new Date(2026, 2, 10, 12))

    const [module] = await store.listModules()
    expect(module.name).toBe('Web-Grundlagen')
    expect(module.cardCount).toBe(20)
    expect(module.pdfs).toHaveLength(3)
    expect((await store.getProgress(module.id)).length).toBeGreaterThan(5)
    expect((await store.getStudyDays()).map((d) => d.day)).toEqual([
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
    ])
  })

  it('does not seed twice', async () => {
    await seedDemo(store)
    await seedDemo(store)
    expect(await store.listModules()).toHaveLength(1)
  })

  it('points every card to the PDF page with its question topic', async () => {
    const { cards, files } = createDemoContent()
    const pages = await extractTextFromSlides(files)

    for (const card of cards) {
      const page = pages[card.sourceFile][card.sourcePage - 1]
      const firstPoint = card.back.split('\n')[0].replace('• ', '')
      expect(page).toContain(firstPoint)
    }
  })
})

describe('editing a module', () => {
  const card = (id, front) => ({ id, front, back: 'b', sourceFile: null, sourcePage: null })
  const state = { tag: 'mittel', nextReviewDate: '2026-01-02' }
  const rating = (cardId, moduleId) => ({ id: `r-${cardId}`, cardId, moduleId, rating: 3, day: 'd' })

  it('keeps progress of kept cards and drops removed ones', async () => {
    const id = await store.saveModule({ name: 'M' }, { cards: [card('a', 'A'), card('b', 'B')] })
    await store.saveReview(rating('a', id), state)
    await store.saveReview(rating('b', id), state)
    await store.setCardHidden('a', true)

    await store.saveModule({ id, name: 'M2' }, { cards: [card('c', 'C'), card('a', 'A neu')] })

    const cards = await store.getCards(id)
    expect(cards.map((c) => c.front)).toEqual(['C', 'A neu'])
    expect(cards[1].hidden).toBe(true)
    expect((await store.getProgress(id)).map((p) => p.cardId)).toEqual(['a'])
    expect((await store.listModules())[0]).toMatchObject({ name: 'M2', cardCount: 1 })
  })

  it('replaces a PDF with the same name and removes on request', async () => {
    const pdf = (name, text) => new File([text], name, { type: 'application/pdf' })
    const cards = [card('a', 'A')]
    const id = await store.saveModule({ name: 'M' }, { cards, files: [pdf('x.pdf', 'old')] })
    await store.saveModule({ id, name: 'M' }, { cards, files: [pdf('x.pdf', 'new')] })

    const [module] = await store.listModules()
    expect(module.pdfs).toHaveLength(1)
    expect(await (await store.getPdf(id, 'x.pdf')).text()).toBe('new')

    await store.saveModule({ id, name: 'M' }, { cards, removedPdfIds: [module.pdfs[0].id] })
    expect(await store.getPdf(id, 'x.pdf')).toBeNull()
  })

  it('deletes everything that belongs to a module', async () => {
    const id = await store.saveModule({ name: 'M' }, { cards: [card('a', 'A')] })
    await store.saveReview(rating('a', id), state)
    await store.deleteModule(id)

    expect(await store.listModules()).toEqual([])
    expect(await store.getCards(id)).toEqual([])
    expect(await store.getProgress()).toEqual([])
  })
})
