// Data store that keeps everything in the browser (IndexedDB). Used by the demo.
//
// Both stores implement the same interface:
//   listModules()                        -> [{ id, name, description, createdAt, cardCount, pdfs }]
//   saveModule(module, { cards, files, removedPdfIds }) -> id
//   deleteModule(id)
//   getCards(moduleId)                   -> cards in order, including hidden ones
//   setCardHidden(cardId, hidden)
//   getPdf(moduleId, fileName)           -> Blob | null
//   getProgress(moduleId?)               -> [progress]
//   saveReview(review, progress)
//   resetProgress(moduleId, cardIds?)
//   getStudyDays()                       -> [{ day, reviews, correct }]
import { openDB } from 'idb'
import { createId } from '../lib/id.js'

const KEY_PATHS = { modules: 'id', cards: 'id', pdfs: 'id', progress: 'cardId', reviews: 'id' }
const BY_MODULE = ['cards', 'pdfs', 'progress']

function openDatabase(name) {
  return openDB(name, 1, {
    upgrade(db) {
      for (const [store, keyPath] of Object.entries(KEY_PATHS)) {
        const objectStore = db.createObjectStore(store, { keyPath })
        if (BY_MODULE.includes(store)) objectStore.createIndex('moduleId', 'moduleId')
      }
    },
  })
}

export function createLocalStore({ name = 'studyflash-demo' } = {}) {
  let connection
  const database = () => (connection ??= openDatabase(name))
  const ofModule = async (store, moduleId) =>
    (await database()).getAllFromIndex(store, 'moduleId', moduleId)

  return {
    async listModules() {
      const modules = await (await database()).getAll('modules')
      const withDetails = modules.map(async (module) => ({
        ...module,
        cardCount: (await ofModule('cards', module.id)).filter((card) => !card.hidden).length,
        pdfs: (await ofModule('pdfs', module.id)).map(({ id, name }) => ({ id, name })),
      }))
      const result = await Promise.all(withDetails)
      return result.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },

    async saveModule(module, { cards, files = [], removedPdfIds = [] }) {
      const id = module.id ?? createId()
      // Read files first: a transaction closes while waiting for anything else.
      const uploads = await Promise.all(
        files.map(async (file) => ({
          id: createId(),
          moduleId: id,
          name: file.name,
          data: await file.arrayBuffer(),
        })),
      )

      const db = await database()
      const tx = db.transaction(['modules', 'cards', 'pdfs', 'progress'], 'readwrite')
      const modules = tx.objectStore('modules')
      const cardStore = tx.objectStore('cards')
      const pdfs = tx.objectStore('pdfs')

      const previous = await modules.get(id)
      await modules.put({
        id,
        name: module.name,
        description: module.description ?? '',
        createdAt: previous?.createdAt ?? new Date().toISOString(),
      })

      for (const pdf of await pdfs.index('moduleId').getAll(id)) {
        const replaced = uploads.some((upload) => upload.name === pdf.name)
        if (replaced || removedPdfIds.includes(pdf.id)) await pdfs.delete(pdf.id)
      }
      for (const upload of uploads) await pdfs.put(upload)

      const existing = new Map((await cardStore.index('moduleId').getAll(id)).map((c) => [c.id, c]))
      const keep = new Set(cards.map((card) => card.id))
      for (const cardId of existing.keys()) {
        if (keep.has(cardId)) continue
        await cardStore.delete(cardId)
        await tx.objectStore('progress').delete(cardId)
      }
      for (const [position, card] of cards.entries()) {
        const hidden = existing.get(card.id)?.hidden ?? false
        await cardStore.put({ ...card, moduleId: id, position, hidden })
      }

      await tx.done
      return id
    },

    async deleteModule(id) {
      const db = await database()
      const tx = db.transaction(['modules', ...BY_MODULE], 'readwrite')
      await tx.objectStore('modules').delete(id)
      for (const store of BY_MODULE) {
        const objectStore = tx.objectStore(store)
        for (const key of await objectStore.index('moduleId').getAllKeys(id)) {
          await objectStore.delete(key)
        }
      }
      await tx.done
    },

    async getCards(moduleId) {
      return (await ofModule('cards', moduleId)).sort((a, b) => a.position - b.position)
    },

    async setCardHidden(cardId, hidden) {
      const db = await database()
      const card = await db.get('cards', cardId)
      if (card) await db.put('cards', { ...card, hidden })
    },

    async getPdf(moduleId, fileName) {
      const pdf = (await ofModule('pdfs', moduleId)).find((entry) => entry.name === fileName)
      return pdf ? new Blob([pdf.data], { type: 'application/pdf' }) : null
    },

    async getProgress(moduleId) {
      if (moduleId) return ofModule('progress', moduleId)
      return (await database()).getAll('progress')
    },

    async saveReview(review, progress) {
      const db = await database()
      if (!(await db.get('cards', review.cardId))) return
      await db.put('reviews', review)
      await db.put('progress', { ...progress, cardId: review.cardId, moduleId: review.moduleId })
    },

    async resetProgress(moduleId, cardIds) {
      const ids = cardIds ?? (await ofModule('progress', moduleId)).map((entry) => entry.cardId)
      const db = await database()
      const tx = db.transaction('progress', 'readwrite')
      for (const cardId of ids) await tx.store.delete(cardId)
      await tx.done
    },

    async getStudyDays() {
      const days = new Map()
      for (const { day, rating } of await (await database()).getAll('reviews')) {
        const entry = days.get(day) ?? { day, reviews: 0, correct: 0 }
        entry.reviews += 1
        if (rating >= 3) entry.correct += 1
        days.set(day, entry)
      }
      return [...days.values()].sort((a, b) => a.day.localeCompare(b.day))
    },

    async clear() {
      const db = await database()
      const tx = db.transaction(Object.keys(KEY_PATHS), 'readwrite')
      for (const store of Object.keys(KEY_PATHS)) await tx.objectStore(store).clear()
      await tx.done
    },
  }
}
