/**
 * offline: the server could not be reached, try again later.
 * permanent: the server rejected the request, retrying will not help.
 */
export class StoreError extends Error {
  constructor(message, { offline = false, permanent = false, cause } = {}) {
    super(message, { cause })
    this.name = 'StoreError'
    this.offline = offline
    this.permanent = permanent
  }
}

const NETWORK_FAILURE = /failed to fetch|fetch failed|networkerror|load failed/i
// Client errors that may succeed later: sign-in, rate limit, timeout.
const RETRYABLE = new Set([401, 403, 408, 429])

export function toStoreError(error, status = Number(error?.status ?? error?.statusCode)) {
  const offline = status === 0 || NETWORK_FAILURE.test(error?.message ?? '')
  if (offline) {
    return new StoreError('Keine Verbindung zum Server.', { offline: true, cause: error })
  }
  const permanent = status >= 400 && status < 500 && !RETRYABLE.has(status)
  return new StoreError(error?.message || 'Unbekannter Fehler.', { permanent, cause: error })
}
