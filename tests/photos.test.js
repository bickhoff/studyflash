import { access } from 'node:fs/promises'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPhotoHandler } from '../netlify/functions/photo.mjs'
import { createDemoContent } from '../src/data/demoContent.js'
import { DEMO_PHOTOS } from '../src/data/demoPhotos.js'
import { cardsToJson, editableCard, parseCards } from '../src/lib/importCards.js'
import { createPhotoFinder } from '../src/lib/photos.js'

const json = (data, status = 200) => Response.json(data, { status })

describe('photo search function', () => {
  const env = {
    UNSPLASH_ACCESS_KEY: 'unsplash-key',
    VITE_SUPABASE_URL: 'https://example.supabase.co/',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  }
  const found = {
    urls: { small: 'https://images.unsplash.com/photo-1?ixid=a' },
    links: { download_location: 'https://api.unsplash.com/photos/1/download' },
    user: { name: 'Sam', links: { html: 'https://unsplash.com/@sam' } },
  }
  let calls
  let searchStatus

  const request = async (url, options) => {
    calls.push({ url, options })
    if (url.endsWith('/auth/v1/user')) {
      return json({}, options.headers.authorization === 'Bearer good' ? 200 : 401)
    }
    if (url.includes('/search/photos')) return json({ results: [found] }, searchStatus)
    return json({})
  }

  const ask = (query, token, variables = env) =>
    createPhotoHandler({ env: variables, request })(
      new Request(`https://site.example/api/photo?query=${query}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }),
    )

  beforeEach(() => {
    calls = []
    searchStatus = 200
  })

  it('returns a photo with its credit and reports the use', async () => {
    const response = await ask('server room', 'good')
    const text = await response.text()

    expect(response.status).toBe(200)
    expect(JSON.parse(text).photo).toEqual({
      url: found.urls.small,
      author: 'Sam',
      authorUrl: 'https://unsplash.com/@sam?utm_source=studyflash&utm_medium=referral',
    })
    expect(text).not.toContain('unsplash-key')
    expect(calls.at(-1).url).toBe(found.links.download_location)
  })

  it('does not search for visitors or with an invalid sign-in', async () => {
    expect((await ask('server')).status).toBe(401)
    expect((await ask('server', 'forged')).status).toBe(401)
    expect(calls.some((call) => call.url.includes('unsplash'))).toBe(false)
  })

  it('says when it is not configured, the query is bad or the limit is used up', async () => {
    expect((await ask('server', 'good', { ...env, UNSPLASH_ACCESS_KEY: '' })).status).toBe(501)
    expect((await ask('x'.repeat(101), 'good')).status).toBe(400)
    searchStatus = 403
    expect((await ask('server', 'good')).status).toBe(429)
  })
})

describe('photo finder', () => {
  const bundled = { padlock: { url: '/demo-photos/lock.jpg' } }
  const remote = { url: 'https://images.unsplash.com/photo-2' }
  let stored
  const storage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  }
  const create = (request, token = 'token') =>
    createPhotoFinder({ bundled, storage, request, getToken: async () => token })

  beforeEach(() => {
    stored = new Map()
  })

  it('uses a bundled photo without asking the server', async () => {
    const request = vi.fn()
    expect(await create(request).find(' Padlock ')).toBe(bundled.padlock)
    expect(request).not.toHaveBeenCalled()
  })

  it('asks the server once per search term', async () => {
    const request = vi.fn(async () => json({ photo: remote }))
    const finder = create(request)

    expect(await Promise.all([finder.find('server'), finder.find('server')])).toEqual([
      remote,
      remote,
    ])
    expect(await create(request).find('server')).toEqual(remote)
    expect(finder.peek('server')).toEqual(remote)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][1].headers.Authorization).toBe('Bearer token')
  })

  it('does not ask without a sign-in', async () => {
    const request = vi.fn()
    expect(await create(request, null).find('server')).toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('stops asking when the site has no photo search', async () => {
    const request = vi.fn(async () => new Response('<!doctype html>'))
    const finder = create(request)
    expect(await finder.find('server')).toBeNull()
    expect(await finder.find('globe')).toBeNull()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('tries again after being offline', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(json({ photo: remote }))
    const finder = create(request)
    expect(await finder.find('server')).toBeNull()
    expect(await finder.find('server')).toEqual(remote)
  })
})

describe('sample module', () => {
  it('has a photo file for every card', async () => {
    for (const card of createDemoContent().cards) {
      expect(DEMO_PHOTOS[card.imageQuery], card.front).toBeDefined()
    }
    for (const { url } of Object.values(DEMO_PHOTOS)) {
      await expect(access(`public${url}`)).resolves.toBeUndefined()
    }
  })
})

describe('editing a module', () => {
  it('keeps every field of its cards, including the photo search term', () => {
    const card = {
      id: 'a',
      front: 'F',
      back: 'B',
      sourceFile: 'a.pdf',
      sourcePage: 2,
      bulletPoints: true,
      frontBulletPoints: true,
      icon: 'book',
      imageQuery: 'padlock',
    }
    const stored = { ...card, moduleId: 'm', position: 0, hidden: false }

    const [saved] = parseCards(cardsToJson([editableCard(stored)]), { existing: [stored] })

    expect(saved).toEqual({ ...card, slideTitle: null, slideContent: null })
  })
})
