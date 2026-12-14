import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { StoreError } from '../src/data/errors.js'
import { createOfflineStore } from '../src/data/offlineStore.js'

let online
let rejectWith
let sent
let store
let counter = 0

const remote = {
  async listModules() {
    if (!online) throw new StoreError('offline', { offline: true })
    return [{ id: 'm' }]
  },
  async getProgress() {
    if (!online) throw new StoreError('offline', { offline: true })
    return sent.map(({ progress }) => progress)
  },
  async getPdf() {
    if (!online) throw new StoreError('offline', { offline: true })
    return new Blob(['pdf'], { type: 'application/pdf' })
  },
  async saveReview(review, progress) {
    if (!online) throw new StoreError('offline', { offline: true })
    if (rejectWith) throw rejectWith
    sent.push({ review, progress })
  },
}

const rating = (id, minute = 0) => ({
  id,
  cardId: `card-${id}`,
  moduleId: 'm',
  rating: 3,
  reviewedAt: `2026-03-10T10:0${minute}:00Z`,
})

beforeEach(() => {
  online = true
  rejectWith = null
  sent = []
  counter += 1
  store = createOfflineStore(remote, { name: `offline-${counter}` })
})

describe('reading', () => {
  it('falls back to the last copy when offline', async () => {
    await store.listModules()
    await (await store.getPdf('m', 'a.pdf')).text()
    online = false

    expect(await store.listModules()).toEqual([{ id: 'm' }])
    expect(await (await store.getPdf('m', 'a.pdf')).text()).toBe('pdf')
  })

  it('reports the error if nothing was stored yet', async () => {
    online = false
    await expect(store.listModules()).rejects.toThrow('offline')
  })
})

describe('rating while offline', () => {
  it('keeps the rating, shows its effect and sends it later', async () => {
    await store.getProgress('m')
    online = false
    await store.saveReview(rating('a'), { tag: 'mittel' })

    expect(await store.pendingCount()).toBe(1)
    expect(await store.getProgress('m')).toMatchObject([{ cardId: 'card-a', tag: 'mittel' }])

    online = true
    await store.flush()
    expect(sent.map((s) => s.review.id)).toEqual(['a'])
    expect(await store.pendingCount()).toBe(0)
  })

  it('sends in the order of rating and only the latest correction', async () => {
    online = false
    await store.saveReview(rating('b', 2), { tag: 'mittel' })
    await store.saveReview(rating('a', 1), { tag: 'mittel' })
    await store.saveReview(rating('b', 3), { tag: 'einfach' })
    online = true
    await store.flush()

    expect(sent.map((s) => [s.review.id, s.progress.tag])).toEqual([
      ['a', 'mittel'],
      ['b', 'einfach'],
    ])
  })
})

describe('server errors', () => {
  it('drops a rating the server will never accept', async () => {
    rejectWith = new StoreError('invalid', { permanent: true })
    await expect(store.saveReview(rating('a'), {})).rejects.toThrow('invalid')
    expect(await store.pendingCount()).toBe(0)
  })

  it('still reads while a rating cannot be sent', async () => {
    rejectWith = new StoreError('server is busy')
    await store.saveReview(rating('a'), {}).catch(() => {})
    expect(await store.listModules()).toEqual([{ id: 'm' }])
  })

  it('keeps a rating after a temporary error', async () => {
    rejectWith = new StoreError('server is busy')
    await expect(store.saveReview(rating('a'), {})).rejects.toThrow('server is busy')
    expect(await store.pendingCount()).toBe(1)
  })
})
