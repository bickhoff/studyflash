// Photo search for the pictures on the cards. It runs on the server, so the
// Unsplash key never reaches the browser, and it only answers signed-in users.
const UTM = 'utm_source=studyflash&utm_medium=referral'

const reply = (status, data) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })

const fail = (status, error) => reply(status, { error })

export function createPhotoHandler({ env, request: send = fetch }) {
  return async function handle(request) {
    if (request.method !== 'GET') return fail(405, 'method not allowed')

    const key = env.UNSPLASH_ACCESS_KEY
    const server = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
    const apikey = env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!key || !server || !apikey) return fail(501, 'photo search is not configured')

    const query = new URL(request.url).searchParams.get('query')?.trim()
    if (!query || query.length > 100) return fail(400, 'query is missing or too long')

    // Supabase tells whether the token belongs to a signed-in user.
    const authorization = request.headers.get('authorization')
    if (!authorization) return fail(401, 'sign-in required')
    const user = await send(`${server}/auth/v1/user`, { headers: { apikey, authorization } })
    if (!user.ok) return fail(401, 'sign-in required')

    const headers = { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' }
    const parameters = new URLSearchParams({
      query,
      per_page: '1',
      orientation: 'landscape',
      content_filter: 'high',
    })
    const search = await send(`https://api.unsplash.com/search/photos?${parameters}`, { headers })
    // Unsplash answers 403 once the hourly limit is used up.
    if (search.status === 403 || search.status === 429) return fail(429, 'photo limit reached')
    if (!search.ok) return fail(502, 'photo search failed')

    const [found] = (await search.json()).results
    if (!found) return reply(200, { photo: null })

    // The API guidelines ask to report that a photo is being used.
    await send(found.links.download_location, { headers }).catch(() => {})

    return reply(200, {
      photo: {
        url: found.urls.small,
        author: found.user.name,
        authorUrl: `${found.user.links.html}?${UTM}`,
      },
    })
  }
}

export default (request) => createPhotoHandler({ env: process.env })(request)

export const config = { path: '/api/photo' }
