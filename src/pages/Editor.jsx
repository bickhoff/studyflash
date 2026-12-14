import { useMemo, useState } from 'react'
import CardsInput from '../components/editor/CardsInput.jsx'
import PdfPicker from '../components/editor/PdfPicker.jsx'
import { Button, LoadState, PageHeader, Panel } from '../components/ui.jsx'
import { chapterOf, chapterTitle } from '../lib/deck.js'
import { createId } from '../lib/id.js'
import { cardsToJson, editableCard, parseCards } from '../lib/importCards.js'
import { href, navigate } from '../lib/router.js'
import { saveDraft } from '../lib/saveDraft.js'
import { cardCount } from '../lib/text.js'
import { useModule } from '../lib/useModule.js'
import { useSession } from '../session/sessionContext.js'

function Preview({ result, pdfNames }) {
  if (!result) return null
  if (result.error) {
    return (
      <p role="alert" className="mt-3 text-sm text-red-300">
        {result.error}
      </p>
    )
  }

  const chapters = [...new Set(result.cards.map(chapterOf))]
  const missing = [
    ...new Set(result.cards.map((c) => c.sourceFile).filter((f) => f && !pdfNames.has(f))),
  ]

  return (
    <div className="mt-3 text-sm">
      <p className="text-emerald-300">
        {cardCount(result.cards.length)} in {chapters.length === 1 ? 'einem Kapitel' : `${chapters.length} Kapiteln`}:{' '}
        {chapters.map(chapterTitle).join(', ')}
      </p>
      {missing.length > 0 && (
        <p className="mt-1 text-orange-300">
          Noch ohne PDF: {missing.join(', ')}. Die Dateinamen müssen genau übereinstimmen.
        </p>
      )}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <Panel as="section" className="p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </Panel>
  )
}

function EditorForm({ module, existing }) {
  const { store } = useSession()
  const [id] = useState(() => module?.id ?? createId())
  const [name, setName] = useState(module?.name ?? '')
  const [description, setDescription] = useState(module?.description ?? '')
  const [text, setText] = useState(() => (module ? cardsToJson(existing.map(editableCard)) : ''))
  const [files, setFiles] = useState([])
  const [removedPdfIds, setRemovedPdfIds] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const result = useMemo(() => {
    if (!text.trim()) return null
    try {
      return { cards: parseCards(text, { existing }) }
    } catch (failure) {
      return { error: failure.message }
    }
  }, [text, existing])

  const stored = (module?.pdfs ?? []).filter((pdf) => !removedPdfIds.includes(pdf.id))
  const pdfNames = new Set([...stored, ...files].map((pdf) => pdf.name))
  const back = href(module ? `/module/${module.id}` : '/')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await saveDraft(store, {
        id,
        isNew: !module,
        name,
        description,
        text,
        existing,
        files,
        removedPdfIds,
      })
      navigate(`/module/${id}`)
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader title={module ? 'Modul bearbeiten' : 'Neues Modul'} back={back} />

      <Section title="1. Modul">
        <input
          className="input mb-3"
          aria-label="Name des Moduls"
          placeholder="Name des Moduls"
          maxLength={200}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <textarea
          className="input h-20"
          aria-label="Beschreibung"
          placeholder="Kurze Beschreibung (optional)"
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Section>

      <Section title="2. Vorlesungsfolien (PDF)">
        <p className="mb-3 text-sm text-white/70">
          Lade die Folien deiner Vorlesung hoch. Beim Lernen öffnest du zu jeder Frage die passende
          Originalfolie.
        </p>
        <PdfPicker
          stored={stored}
          files={files}
          onChangeFiles={setFiles}
          onRemoveStored={(pdfId) => setRemovedPdfIds([...removedPdfIds, pdfId])}
          onError={setError}
        />
      </Section>

      <Section title="3. Karten">
        <CardsInput value={text} onChange={setText} />
        <Preview result={result} pdfNames={pdfNames} />
      </Section>

      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <a className="btn btn-glass" href={back}>
          Abbrechen
        </a>
        <Button
          type="submit"
          variant="primary"
          disabled={busy || !name.trim() || !result?.cards}
        >
          {busy ? 'Speichert …' : 'Speichern'}
        </Button>
      </div>
    </form>
  )
}

const NO_CARDS = []

function ExistingModule({ moduleId }) {
  const state = useModule(moduleId)
  return (
    <LoadState state={state}>
      {(data) => <EditorForm module={data.module} existing={data.allCards} />}
    </LoadState>
  )
}

export default function Editor({ moduleId }) {
  return (
    <main className="mx-auto max-w-2xl">
      {moduleId ? <ExistingModule moduleId={moduleId} /> : <EditorForm existing={NO_CARDS} />}
    </main>
  )
}
