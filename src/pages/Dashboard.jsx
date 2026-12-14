import { useCallback, useState } from 'react'
import { ChartColumn, LogOut, Pencil, Plus, Settings, Trash2 } from 'lucide-react'
import SettingsDialog from '../components/SettingsDialog.jsx'
import { ConfirmDialog, IconButton, LoadState, PageHeader, Panel } from '../components/ui.jsx'
import { href } from '../lib/router.js'
import { cardCount } from '../lib/text.js'
import { useAsync } from '../lib/useAsync.js'
import { useSession } from '../session/sessionContext.js'

function ModuleCard({ module, onDelete }) {
  return (
    <Panel as="article" className="flex flex-col p-5">
      <h2 className="text-lg font-semibold">{module.name}</h2>
      <p className="mt-1 flex-1 text-sm text-white/70">{module.description}</p>
      <p className="mt-4 text-xs text-white/60">
        {cardCount(module.cardCount)} · erstellt am{' '}
        {new Date(module.createdAt).toLocaleDateString('de-DE')}
      </p>
      <div className="mt-3 flex gap-2">
        <a className="btn btn-primary flex-1" href={href(`/module/${module.id}`)}>
          Lernen
        </a>
        <a
          className="btn btn-glass !p-2"
          href={href(`/module/${module.id}/edit`)}
          aria-label={`${module.name} bearbeiten`}
          title="Bearbeiten"
        >
          <Pencil className="h-5 w-5" />
        </a>
        <IconButton label={`${module.name} löschen`} onClick={onDelete}>
          <Trash2 className="h-5 w-5" />
        </IconButton>
      </div>
    </Panel>
  )
}

export default function Dashboard() {
  const { store, user, isDemo, endDemo, signOut } = useSession()
  const load = useCallback(() => store.listModules(), [store])
  const state = useAsync(load)
  const [showSettings, setShowSettings] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const [unsent, setUnsent] = useState(false)
  const [error, setError] = useState('')

  const attempt = async (action) => {
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(failure.message)
    }
  }

  const leave = () =>
    attempt(async () => {
      if (isDemo) await endDemo()
      else if (!(await signOut(store))) setUnsent(true)
    })

  return (
    <main>
      <PageHeader
        title={isDemo ? 'Deine Lernmodule' : `Willkommen zurück, ${user.name}!`}
        subtitle={isDemo ? 'Demo-Modus' : 'Deine Lernmodule'}
        actions={
          <>
            <a className="btn btn-glass !p-2" href={href('/stats')} aria-label="Statistik" title="Statistik">
              <ChartColumn className="h-5 w-5" />
            </a>
            <IconButton label="Einstellungen" onClick={() => setShowSettings(true)}>
              <Settings className="h-5 w-5" />
            </IconButton>
            <IconButton label={isDemo ? 'Demo beenden' : 'Abmelden'} onClick={leave}>
              <LogOut className="h-5 w-5" />
            </IconButton>
          </>
        }
      />

      {error && (
        <p role="alert" className="mb-4 text-red-300">
          {error}
        </p>
      )}

      <LoadState state={state}>
        {(modules) => (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <ModuleCard key={module.id} module={module} onDelete={() => setToDelete(module)} />
            ))}
            <a
              href={href('/new')}
              className="panel flex min-h-44 flex-col items-center justify-center gap-2 border-dashed p-5 hover:bg-white/15"
            >
              <Plus className="h-8 w-8" />
              Neues Modul erstellen
            </a>
          </div>
        )}
      </LoadState>

      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}

      {toDelete && (
        <ConfirmDialog
          title="Modul löschen?"
          message={`„${toDelete.name}“ wird mit allen Karten, PDFs und dem Lernstand gelöscht.`}
          confirmLabel="Löschen"
          onClose={() => setToDelete(null)}
          onConfirm={async () => {
            await store.deleteModule(toDelete.id)
            state.reload()
          }}
        />
      )}

      {unsent && (
        <ConfirmDialog
          title="Noch nicht übertragen"
          message="Einige Bewertungen konnten noch nicht gespeichert werden. Beim Abmelden gehen sie verloren."
          confirmLabel="Trotzdem abmelden"
          onClose={() => setUnsent(false)}
          onConfirm={() => signOut(store, { force: true })}
        />
      )}
    </main>
  )
}
