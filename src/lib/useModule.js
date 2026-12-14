import { useCallback } from 'react'
import { useSession } from '../session/sessionContext.js'
import { byCard } from './deck.js'
import { createId } from './id.js'
import { useAsync } from './useAsync.js'

/** A module with its cards and the learning progress. */
export function useModule(moduleId) {
  const { store } = useSession()

  const load = useCallback(async () => {
    const [modules, cards, progress] = await Promise.all([
      store.listModules(),
      store.getCards(moduleId),
      store.getProgress(moduleId),
    ])
    const module = modules.find((entry) => entry.id === moduleId)
    if (!module) throw new Error('Dieses Modul gibt es nicht.')

    return {
      loadId: createId(),
      module,
      cards: cards.filter((card) => !card.hidden),
      hiddenCards: cards.filter((card) => card.hidden),
      allCards: cards,
      progress: byCard(progress),
    }
  }, [store, moduleId])

  return useAsync(load)
}
