// Minimal hash router: works on any static host and keeps the back button usable.
import { useMemo, useSyncExternalStore } from 'react'

const subscribe = (listener) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return useMemo(() => {
    const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
    return {
      segments: path.split('/').filter(Boolean).map(decodeURIComponent),
      query: Object.fromEntries(new URLSearchParams(query)),
    }
  }, [hash])
}

export function href(path, query) {
  const search = query ? `?${new URLSearchParams(query)}` : ''
  return `#${path}${search}`
}

export function navigate(path, query) {
  window.location.hash = href(path, query)
}
