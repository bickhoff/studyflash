// Wraps the server store so that learning keeps working without a connection:
// reads fall back to the last copy, ratings wait in an outbox until they can
// be sent. Creating and editing modules needs a connection.
import { openDB } from 'idb'

export function createOfflineStore(remote, { name }) {
  let connection
  const database = () =>
    (connection ??= openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore('cache')
        db.createObjectStore('outbox', { keyPath: 'review.id' })
      },
    }))

  const readCache = async (key) => (await database()).get('cache', key)
  const writeCache = async (key, value) => (await database()).put('cache', value, key)

  async function sendOutbox() {
    const db = await database()
    const entries = await db.getAll('outbox')
    entries.sort((a, b) => a.review.reviewedAt.localeCompare(b.review.reviewedAt))

    for (const entry of entries) {
      let rejected = null
      try {
        await remote.saveReview(entry.review, entry.progress)
      } catch (error) {
        if (error.offline) return
        if (!error.permanent) throw error
        rejected = error
      }
      // Keep the entry if the card was rated again while it was being sent.
      const tx = db.transaction('outbox', 'readwrite')
      const current = await tx.store.get(entry.review.id)
      if (current?.review.reviewedAt === entry.review.reviewedAt) {
        await tx.store.delete(entry.review.id)
      }
      await tx.done
      if (rejected) throw rejected
    }
  }

  // One run at a time.
  let queue = Promise.resolve()
  function flush() {
    const next = queue.then(sendOutbox)
    queue = next.catch(() => {})
    return next
  }

  async function cached(key, load) {
    try {
      // Pending ratings go first, otherwise older server data would win. A rating
      // that cannot be sent right now must not block reading.
      await flush().catch(() => {})
      const value = await load()
      await writeCache(key, value)
      return value
    } catch (error) {
      const copy = await readCache(key)
      if (copy === undefined) throw error
      return copy
    }
  }

  async function updateCachedProgress(key, progress) {
    const list = await readCache(key)
    if (!list) return
    await writeCache(key, [...list.filter((p) => p.cardId !== progress.cardId), progress])
  }

  return {
    listModules: () => cached('modules', () => remote.listModules()),
    getCards: (moduleId) => cached(`cards:${moduleId}`, () => remote.getCards(moduleId)),
    getProgress: (moduleId) =>
      cached(`progress:${moduleId ?? 'all'}`, () => remote.getProgress(moduleId)),
    getStudyDays: () => cached('studyDays', () => remote.getStudyDays()),

    async getPdf(moduleId, fileName) {
      const key = `pdf:${moduleId}:${fileName}`
      const stored = await cached(key, async () => {
        const blob = await remote.getPdf(moduleId, fileName)
        return blob && { data: await blob.arrayBuffer() }
      })
      return stored && new Blob([stored.data], { type: 'application/pdf' })
    },

    async saveReview(review, progress) {
      const entry = { ...progress, cardId: review.cardId, moduleId: review.moduleId }
      await (await database()).put('outbox', { review, progress: entry })
      await updateCachedProgress(`progress:${review.moduleId}`, entry)
      await updateCachedProgress('progress:all', entry)
      await flush()
    },

    async resetProgress(moduleId, cardIds) {
      await flush()
      await remote.resetProgress(moduleId, cardIds)
      const db = await database()
      await db.delete('cache', `progress:${moduleId}`)
      await db.delete('cache', 'progress:all')
    },

    saveModule: (module, content) => remote.saveModule(module, content),
    deleteModule: (id) => remote.deleteModule(id),
    setCardHidden: (cardId, hidden) => remote.setCardHidden(cardId, hidden),

    flush,
    pendingCount: async () => (await database()).count('outbox'),

    /** Removes all local copies, e.g. when signing out. */
    async clear() {
      const db = await database()
      await db.clear('cache')
      await db.clear('outbox')
    },
  }
}
