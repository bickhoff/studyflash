import { createContext, useContext } from 'react'

export const SessionContext = createContext(null)

/** { status, store, user, isDemo, startDemo, endDemo, … } */
export const useSession = () => useContext(SessionContext)
