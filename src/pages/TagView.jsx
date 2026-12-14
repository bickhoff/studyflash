import { useState } from 'react'
import { Button, ConfirmDialog, LoadState, PageHeader, Panel } from '../components/ui.jsx'
import { tagOf } from '../lib/deck.js'
import { href } from '../lib/router.js'
import { TAGS } from '../lib/scheduler.js'
import { cardCount } from '../lib/text.js'
import { useModule } from '../lib/useModule.js'
import { useSession } from '../session/sessionContext.js'

const formatDay = (day) => day.split('-').reverse().join('.')

function TagColumn({ tag, cards, progress, moduleId, onReset }) {
  const [open, setOpen] = useState(false)
  const { label, color } = TAGS[tag]
  const rated = cards.filter((card) => progress.has(card.id))

  return (
    <Panel as="section" className="border-t-4 p-4" style={{ borderTopColor: color }}>
      <h2 className="font-semibold">{label}</h2>
      <p className="my-2 text-3xl font-semibold">{cards.length}</p>
      <div className="space-y-2">
        {cards.length > 0 && (
          <a
            className="btn btn-primary w-full"
            href={href(`/module/${moduleId}/study`, { mode: 'tag', tag })}
          >
            Lernen
          </a>
        )}
        <Button className="w-full" disabled={cards.length === 0} onClick={() => setOpen(!open)}>
          {open ? 'Ausblenden' : 'Karten anzeigen'}
        </Button>
        <Button className="w-full" disabled={rated.length === 0} onClick={() => onReset(rated)}>
          Zurücksetzen
        </Button>
      </div>
      {open && (
        <ul className="mt-3 space-y-2 text-sm">
          {cards.map((card) => (
            <li key={card.id} className="rounded-lg bg-black/25 p-2">
              {card.front}
              <span className="mt-1 block text-xs text-white/60">
                {progress.has(card.id)
                  ? `Wieder am ${formatDay(progress.get(card.id).nextReviewDate)}`
                  : 'Noch nicht gelernt'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Columns({ data, onChange }) {
  const { store } = useSession()
  const [toReset, setToReset] = useState(null)
  const { module, cards, progress } = data

  return (
    <>
      <PageHeader
        title="Nach Tags lernen"
        subtitle={module.name}
        back={href(`/module/${module.id}`)}
        actions={
          <Button disabled={progress.size === 0} onClick={() => setToReset(cards)}>
            Alles zurücksetzen
          </Button>
        }
      />
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.keys(TAGS).map((tag) => (
          <TagColumn
            key={tag}
            tag={tag}
            cards={cards.filter((card) => tagOf(card, progress) === tag)}
            progress={progress}
            moduleId={module.id}
            onReset={setToReset}
          />
        ))}
      </div>
      {toReset && (
        <ConfirmDialog
          title="Lernstand zurücksetzen?"
          message={`Lernstand von ${cardCount(toReset.length)} löschen? Danach gelten sie wieder als neu.`}
          confirmLabel="Zurücksetzen"
          onClose={() => setToReset(null)}
          onConfirm={async () => {
            await store.resetProgress(
              module.id,
              toReset.map((card) => card.id),
            )
            onChange()
          }}
        />
      )}
    </>
  )
}

export default function TagView({ moduleId }) {
  const state = useModule(moduleId)

  return (
    <main>
      <LoadState state={state}>{(data) => <Columns data={data} onChange={state.reload} />}</LoadState>
    </main>
  )
}
