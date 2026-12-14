import { useState } from 'react'
import { Pencil, Play, RotateCcw, Tags } from 'lucide-react'
import { Button, ConfirmDialog, LoadState, PageHeader, Panel, ProgressBar, Stat } from '../components/ui.jsx'
import { toDateKey } from '../lib/dates.js'
import { chapterTitle, isDue, listChapters } from '../lib/deck.js'
import { href } from '../lib/router.js'
import { cardCount } from '../lib/text.js'
import { useModule } from '../lib/useModule.js'
import { useSession } from '../session/sessionContext.js'

function ChapterRow({ moduleId, chapter }) {
  const query = { mode: 'chapter', chapter: chapter.name, ...(chapter.due === 0 && { all: 1 }) }

  return (
    <li>
      <a
        href={href(`/module/${moduleId}/study`, query)}
        className="panel block p-4 hover:bg-white/15"
      >
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="font-medium">{chapterTitle(chapter.name)}</span>
          <span className="flex-none text-sm text-white/70">
            {chapter.due > 0 ? `${chapter.due} fällig` : 'alles gelernt'} · {cardCount(chapter.total)}
          </span>
        </div>
        <ProgressBar
          value={(chapter.learned / chapter.total) * 100}
          label={`${chapter.learned} von ${chapter.total} Karten gelernt`}
        />
      </a>
    </li>
  )
}

function Overview({ data, onChange }) {
  const { store } = useSession()
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')
  const { module, cards, hiddenCards, progress } = data

  const today = toDateKey(new Date())
  const due = cards.filter((card) => isDue(card, progress, today)).length
  const learned = cards.filter((card) => progress.has(card.id)).length
  const study = `/module/${module.id}/study`

  const showHidden = async () => {
    setError('')
    try {
      for (const card of hiddenCards) await store.setCardHidden(card.id, false)
    } catch (failure) {
      setError(failure.message)
    }
    onChange()
  }

  return (
    <>
      <PageHeader
        title={module.name}
        subtitle={module.description}
        back={href('/')}
        actions={
          <a
            className="btn btn-glass !p-2"
            href={href(`/module/${module.id}/edit`)}
            aria-label="Modul bearbeiten"
            title="Modul bearbeiten"
          >
            <Pencil className="h-5 w-5" />
          </a>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Karten" value={cards.length} />
        <Stat label="Zu lernen" value={due} />
        <Stat label="Gelernt" value={learned} />
      </div>

      <div className="my-6 flex flex-wrap gap-3">
        <a
          className="btn btn-primary flex-1 !py-3"
          href={href(study, due > 0 ? { mode: 'all' } : { mode: 'all', all: 1 })}
        >
          <Play className="h-5 w-5" />
          {due > 0 ? 'Fällige Karten lernen' : 'Alle Karten wiederholen'}
        </a>
        <a className="btn btn-glass flex-1 !py-3" href={href(`/module/${module.id}/tags`)}>
          <Tags className="h-5 w-5" />
          Nach Tags lernen
        </a>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Kapitel</h2>
      <ul className="space-y-3">
        {listChapters(cards, progress, today).map((chapter) => (
          <ChapterRow key={chapter.name} moduleId={module.id} chapter={chapter} />
        ))}
      </ul>

      <Panel className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
        <span className="text-sm text-white/70">
          {hiddenCards.length === 0
            ? 'Keine Karten ausgeblendet'
            : `${cardCount(hiddenCards.length)} ausgeblendet`}
        </span>
        <div className="flex gap-2">
          {hiddenCards.length > 0 && <Button onClick={showHidden}>Wieder einblenden</Button>}
          <Button disabled={progress.size === 0} onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-4 w-4" />
            Lernstand zurücksetzen
          </Button>
        </div>
      </Panel>

      {error && (
        <p role="alert" className="mt-3 text-red-300">
          {error}
        </p>
      )}

      {confirmReset && (
        <ConfirmDialog
          title="Lernstand zurücksetzen?"
          message="Alle Karten dieses Moduls gelten danach wieder als neu."
          confirmLabel="Zurücksetzen"
          onClose={() => setConfirmReset(false)}
          onConfirm={async () => {
            await store.resetProgress(module.id)
            onChange()
          }}
        />
      )}
    </>
  )
}

export default function ModuleOverview({ moduleId }) {
  const state = useModule(moduleId)

  return (
    <main>
      <LoadState state={state}>{(data) => <Overview data={data} onChange={state.reload} />}</LoadState>
    </main>
  )
}
