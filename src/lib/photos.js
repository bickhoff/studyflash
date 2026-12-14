// Finds the photo for a card: one that ships with the app, one found earlier, or
// else a new one from the photo search on the server.
export const PHOTO_CACHE_KEY = 'studyflash-photos'

export function createPhotoFinder({ bundled, getToken, storage, request = (...a) => fetch(...a) }) {
  const pending = new Map()
  // Set once the search turns out to be missing or used up, until the next reload.
  let unavailable = false

  const readCache = () => {
    try {
      return JSON.parse(storage?.getItem(PHOTO_CACHE_KEY)) ?? {}
    } catch {
      return {}
    }
  }

  const remember = (key, photo) => {
    try {
      storage?.setItem(PHOTO_CACHE_KEY, JSON.stringify({ ...readCache(), [key]: photo }))
    } catch {
      // Storage is full or blocked: the photo is looked up again next time.
    }
  }

  const normalize = (query) => query?.trim().toLowerCase() ?? ''

  /** The photo if it is already known, without asking the server. */
  function peek(query) {
    const key = normalize(query)
    return bundled[key] ?? readCache()[key] ?? null
  }

  async function search(key) {
    const token = await getToken()
    if (!token) return null
    const response = await request(`/api/photo?query=${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    // A site without the function answers with the app's own HTML page.
    const isJson = response.headers.get('content-type')?.includes('application/json')
    if (!isJson || [404, 429, 501].includes(response.status)) unavailable = true
    if (!isJson || !response.ok) return null
    const { photo } = await response.json()
    remember(key, photo)
    return photo
  }

  async function find(query) {
    const key = normalize(query)
    if (!key) return null
    if (bundled[key]) return bundled[key]
    const cache = readCache()
    if (key in cache) return cache[key]
    if (unavailable) return null
    if (!pending.has(key)) {
      const lookup = search(key)
        .catch(() => null) // offline: try again later
        .finally(() => pending.delete(key))
      pending.set(key, lookup)
    }
    return pending.get(key)
  }

  return { find, peek }
}
