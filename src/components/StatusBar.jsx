// Top of every page: demo notice, offline notice and the iPhone install hint.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { useSession } from '../session/sessionContext.js'
import { IconButton } from './ui.jsx'

const HINT_KEY = 'studyflash-install-hint'

const subscribeToConnection = (listener) => {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

const isIosBrowser = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) &&
  !navigator.standalone &&
  !window.matchMedia('(display-mode: standalone)').matches

function Notice({ children }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-black/30 px-4 py-2 text-sm">
      {children}
    </div>
  )
}

function InstallHint() {
  const [visible, setVisible] = useState(() => isIosBrowser() && !localStorage.getItem(HINT_KEY))
  if (!visible) return null

  return (
    <Notice>
      <span>Als App installieren: in Safari auf „Teilen“, dann „Zum Home-Bildschirm“.</span>
      <IconButton
        label="Hinweis ausblenden"
        onClick={() => {
          localStorage.setItem(HINT_KEY, 'dismissed')
          setVisible(false)
        }}
      >
        <X className="h-4 w-4" />
      </IconButton>
    </Notice>
  )
}

export default function StatusBar() {
  const { isDemo, store } = useSession()
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine)

  // Send ratings that were collected while offline.
  useEffect(() => {
    if (online) store.flush?.().catch(() => {})
  }, [online, store])

  return (
    <>
      {isDemo && (
        <Notice>
          Demo: Alles bleibt in diesem Browser. Der Lernverlauf ist ein Beispiel.
        </Notice>
      )}
      {!online && !isDemo && (
        <Notice>Offline. Bewertungen werden übertragen, sobald du wieder verbunden bist.</Notice>
      )}
      <InstallHint />
    </>
  )
}
