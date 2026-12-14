import { useCallback, useEffect, useState } from 'react'

/**
 * Runs `load` (memoise it with useCallback) and tracks its result. reload()
 * keeps the old data on screen until the new data has arrived.
 */
export function useAsync(load) {
  const [state, setState] = useState({ loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    load().then(
      (data) => active && setState({ loading: false, data }),
      (error) => active && setState({ loading: false, error }),
    )
    return () => {
      active = false
    }
  }, [load, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { ...state, reload }
}
