import { useEffect } from 'react'

/** Keyboard shortcuts of a study session: { key: handler }. */
export function useStudyKeys(handlers) {
  useEffect(() => {
    const onKeyDown = (event) => {
      const modified = event.metaKey || event.ctrlKey || event.altKey
      // Typing and dialogs keep their own keys.
      if (modified || event.repeat || event.target.closest?.('input, textarea, dialog')) return

      const handler = handlers[event.key.length === 1 ? event.key.toLowerCase() : event.key]
      if (!handler) return
      event.preventDefault()
      handler()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })
}
