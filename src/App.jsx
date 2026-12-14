import { lazy, Suspense, useEffect } from 'react'
import StatusBar from './components/StatusBar.jsx'
import { Spinner } from './components/ui.jsx'
import { navigate, useRoute } from './lib/router.js'
import { useSettings } from './lib/settings.js'
import Dashboard from './pages/Dashboard.jsx'
import Landing from './pages/Landing.jsx'
import ModuleOverview from './pages/ModuleOverview.jsx'
import TagView from './pages/TagView.jsx'
import { useSession } from './session/sessionContext.js'

const Editor = lazy(() => import('./pages/Editor.jsx'))
const Statistics = lazy(() => import('./pages/Statistics.jsx'))
const Study = lazy(() => import('./pages/Study.jsx'))

function Page() {
  const { segments, query } = useRoute()
  const [section, moduleId, view] = segments

  if (section === 'new') return <Editor key="new" />
  if (section === 'stats') return <Statistics />
  if (section !== 'module' || !moduleId) return <Dashboard />

  if (view === 'edit') return <Editor key={moduleId} moduleId={moduleId} />
  if (view === 'tags') return <TagView key={moduleId} moduleId={moduleId} />
  if (view === 'study') {
    // A new key starts a new session, e.g. when moving on to the next chapter.
    const key = `${moduleId}?${new URLSearchParams(query)}`
    return <Study key={key} moduleId={moduleId} query={query} />
  }
  return <ModuleOverview key={moduleId} moduleId={moduleId} />
}

export default function App() {
  const { status, startDemo } = useSession()
  const { darkBackground } = useSettings()
  const demoLink = useRoute().segments[0] === 'demo'

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkBackground)
  }, [darkBackground])

  // Links ending in #/demo open the demo right away.
  useEffect(() => {
    if (!demoLink || status === 'loading') return
    navigate('/')
    startDemo()
  }, [demoLink, status, startDemo])

  return (
    <div className="shell">
      {status === 'loading' && <Spinner />}
      {status === 'signedOut' && <Landing />}
      {status === 'ready' && (
        <>
          <StatusBar />
          <Suspense fallback={<Spinner />}>
            <Page />
          </Suspense>
        </>
      )}
    </div>
  )
}
