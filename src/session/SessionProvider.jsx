// Decides which data store the app talks to: the demo in the browser, or the
// signed-in account on the server.
import { useEffect, useMemo, useState } from 'react'
import { seedDemo } from '../data/demoContent.js'
import { createLocalStore } from '../data/localStore.js'
import { createOfflineStore } from '../data/offlineStore.js'
import { supabase } from '../data/supabaseClient.js'
import { createSupabaseStore } from '../data/supabaseStore.js'
import { PHOTO_CACHE_KEY } from '../lib/photos.js'
import { SessionContext } from './sessionContext.js'

const DEMO_FLAG = 'studyflash-demo'
// Remembered so that the app still opens offline after the login token expired.
const LAST_USER = 'studyflash-user'

let demo
function openDemo() {
  demo ??= (async () => {
    const store = createLocalStore()
    await seedDemo(store)
    return store
  })()
  return demo
}

const toUser = (user) => ({
  id: user.id,
  email: user.email,
  name: user.user_metadata?.display_name || user.email.split('@')[0],
})

function accountState(user) {
  localStorage.setItem(LAST_USER, JSON.stringify(user))
  const store = createOfflineStore(createSupabaseStore(supabase, user.id), {
    name: `studyflash-cache-${user.id}`,
  })
  return { status: 'ready', isDemo: false, user, store }
}

const SIGNED_OUT = { status: 'signedOut' }

async function initialState() {
  if (localStorage.getItem(DEMO_FLAG)) {
    return { status: 'ready', isDemo: true, store: await openDemo() }
  }
  if (!supabase) return SIGNED_OUT

  const { data, error } = await supabase.auth.getSession()
  if (data.session) return accountState(toUser(data.session.user))

  const remembered = localStorage.getItem(LAST_USER)
  if (error && !navigator.onLine && remembered) return accountState(JSON.parse(remembered))
  return SIGNED_OUT
}

export function SessionProvider({ children }) {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let active = true
    initialState().then(
      (next) => active && setState(next),
      () => active && setState(SIGNED_OUT),
    )

    const listener = supabase?.auth.onAuthStateChange((event, session) => {
      if (localStorage.getItem(DEMO_FLAG)) return
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem(LAST_USER)
        setState(SIGNED_OUT)
      } else if (session && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        const user = toUser(session.user)
        setState((current) =>
          current.user?.id === user.id ? { ...current, user } : accountState(user),
        )
      }
    })

    return () => {
      active = false
      listener?.data.subscription.unsubscribe()
    }
  }, [])

  const actions = useMemo(
    () => ({
      canSignIn: Boolean(supabase),

      async startDemo() {
        localStorage.setItem(DEMO_FLAG, '1')
        setState({ status: 'ready', isDemo: true, store: await openDemo() })
      },

      async endDemo() {
        localStorage.removeItem(DEMO_FLAG)
        window.location.hash = ''
        setState(await initialState())
      },

      async resetDemo() {
        const store = await openDemo()
        await store.clear()
        demo = undefined
        window.location.hash = ''
        // Show the loading screen so that every page reads the new data.
        setState({ status: 'loading' })
        setState({ status: 'ready', isDemo: true, store: await openDemo() })
      },

      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          throw new Error(
            error.status === 400 ? 'E-Mail oder Passwort ist falsch.' : error.message,
          )
        }
      },

      /** Returns false if unsent ratings would be lost and force is not set. */
      async signOut(store, { force = false } = {}) {
        await store.flush().catch(() => {})
        if (!force && (await store.pendingCount()) > 0) return false

        const { error } = await supabase.auth.signOut({ scope: 'local' })
        if (error) throw new Error('Abmelden ist nur mit Verbindung möglich.')
        await store.clear()
        localStorage.removeItem(PHOTO_CACHE_KEY)
        window.location.hash = ''
        return true
      },

      async updateAccount({ name, password }) {
        const changes = password ? { password } : { data: { display_name: name } }
        const { error } = await supabase.auth.updateUser(changes)
        if (error) throw new Error(error.message)
      },
    }),
    [],
  )

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
