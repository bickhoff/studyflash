import { lazy, Suspense, useState } from 'react'
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react'
import Flashcard from '../components/Flashcard.jsx'
import SessionSummary from '../components/SessionSummary.jsx'
import { Button, ConfirmDialog, IconButton, LoadState, PageHeader, ProgressBar, Spinner } from '../components/ui.jsx'
import { buildSession, chapterTitle, listChapters, nextChapter, tagOf } from '../lib/deck.js'
import { toDateKey } from '../lib/dates.js'
import { celebrate, flashClass } from '../lib/effects.js'
import { createId } from '../lib/id.js'
import { href, navigate } from '../lib/router.js'
import { RATING, review, TAGS } from '../lib/scheduler.js'
import { useSettings } from '../lib/settings.js'
import { useModule } from '../lib/useModule.js'
import { useStudyKeys } from '../lib/useStudyKeys.js'
import { useSession } from '../session/sessionContext.js'

const PdfViewer = lazy(() => import('../components/PdfViewer.jsx'))

const ANSWERS = [
  { rating: RATING.AGAIN, label: 'Nochmal', style: 'bg-red-500/80 hover:bg-red-500' },
  { rating: RATING.HARD, label: 'Schwer', style: 'bg-orange-500/80 hover:bg-orange-500' },
  { rating: RATING.GOOD, label: 'Gut', style: 'bg-blue-500/80 hover:bg-blue-500' },
  { rating: RATING.EASY, label: 'Einfach', style: 'bg-emerald-500/80 hover:bg-emerald-500' },
]

const sessionTitle = ({ mode, chapter, tag }) => {
  if (mode === 'chapter') return chapterTitle(chapter)
  if (mode === 'tag') return TAGS[tag]?.label ?? 'Tag'
  return 'Fällige Karten'
}

function Session({ data, options, onRestart }) {
  const { store } = useSession()
  const { animations } = useSettings()
  const { module, cards, progress } = data
  const today = toDateKey(new Date())
  const overview = `/module/${module.id}`

  const [queue, setQueue] = useState(() => buildSession(cards, progress, options, today))
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [ratings, setRatings] = useState(() => new Map())
  const [reviewIds] = useState(() => new Map())
  const [flash, setFlash] = useState('')
  const [showPdf, setShowPdf] = useState(false)
  const [confirmHide, setConfirmHide] = useState(false)
  const [error, setError] = useState('')

  const card = queue[index]
  const done = !card
  const following =
    options.mode === 'chapter'
      ? nextChapter(listChapters(cards, progress, today), options.chapter)
      : null

  const goTo = (position) => {
    setIndex(Math.min(Math.max(position, 0), queue.length))
    setRevealed(false)
  }

  const rate = (rating) => {
    if (!revealed || done) return
    const now = new Date()
    // Based on the state before this session: rating a card again corrects it.
    const state = review(progress.get(card.id), rating, now)
    if (!reviewIds.has(card.id)) reviewIds.set(card.id, createId())
    const entry = {
      id: reviewIds.get(card.id),
      cardId: card.id,
      moduleId: module.id,
      rating,
      day: toDateKey(now),
      reviewedAt: now.toISOString(),
    }
    store.saveReview(entry, state).catch((failure) => setError(failure.message))
    setRatings(new Map(ratings).set(card.id, rating))
    if (animations) {
      celebrate(rating)
      setFlash(flashClass(rating))
    }
    goTo(index + 1)
  }

  const startNextChapter = () =>
    navigate(`${overview}/study`, { mode: 'chapter', chapter: following })

  useStudyKeys({
    ' ': () => {
      if (done) return following && startNextChapter()
      if (revealed) goTo(index + 1)
      else setRevealed(true)
    },
    1: () => rate(RATING.AGAIN),
    2: () => rate(RATING.HARD),
    3: () => rate(RATING.GOOD),
    4: () => rate(RATING.EASY),
    ArrowLeft: () => goTo(index - 1),
    ArrowRight: () => !done && goTo(index + 1),
    v: () => card?.sourceFile && setShowPdf(true),
    Escape: () => navigate(overview),
  })

  const hide = async () => {
    await store.setCardHidden(card.id, true)
    setQueue(queue.filter((entry) => entry.id !== card.id))
    setRevealed(false)
  }

  return (
    <>
      <PageHeader
        title={sessionTitle(options)}
        subtitle={module.name}
        back={href(overview)}
        actions={
          !done && (
            <span className="self-center text-sm text-white/70">
              {index + 1} / {queue.length}
            </span>
          )
        }
      />
      <ProgressBar value={queue.length ? (index / queue.length) * 100 : 100} label="Fortschritt" />

      {error && (
        <p role="alert" className="mt-3 text-red-300">
          {error}
        </p>
      )}

      <div className="mt-4">
        {done ? (
          <SessionSummary
            total={queue.length}
            ratings={ratings}
            answers={ANSWERS}
            overview={href(overview)}
            followingChapter={following && chapterTitle(following)}
            onNextChapter={startNextChapter}
            onRestart={onRestart}
          />
        ) : (
          <>
            <Flashcard
              key={`${card.id}-${flash}`}
              card={card}
              tag={tagOf(card, progress)}
              revealed={revealed}
              flash={flash}
              onShowPdf={() => setShowPdf(true)}
            />

            <div className="mt-4">
              {revealed ? (
                <div className="grid grid-cols-4 gap-2">
                  {ANSWERS.map(({ rating, label, style }) => (
                    <button
                      key={rating}
                      type="button"
                      className={`btn flex-col !gap-0 !py-3 ${style}`}
                      onClick={() => rate(rating)}
                    >
                      {label}
                      <span className="text-xs text-white/70 max-sm:hidden">Taste {rating}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <Button variant="primary" className="w-full !py-4" onClick={() => setRevealed(true)}>
                  <Eye className="h-5 w-5" />
                  Antwort zeigen
                  <kbd className="max-sm:hidden">Leertaste</kbd>
                </Button>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2">
              <IconButton label="Vorherige Karte" disabled={index === 0} onClick={() => goTo(index - 1)}>
                <ChevronLeft className="h-5 w-5" />
              </IconButton>
              <Button onClick={() => setConfirmHide(true)}>
                <EyeOff className="h-4 w-4" />
                Ausblenden
              </Button>
              <IconButton label="Karte überspringen" onClick={() => goTo(index + 1)}>
                <ChevronRight className="h-5 w-5" />
              </IconButton>
            </div>
          </>
        )}
      </div>

      {showPdf && card?.sourceFile && (
        <Suspense fallback={<Spinner />}>
          <PdfViewer
            moduleId={module.id}
            fileName={card.sourceFile}
            page={card.sourcePage}
            onClose={() => setShowPdf(false)}
          />
        </Suspense>
      )}

      {confirmHide && (
        <ConfirmDialog
          title="Karte ausblenden?"
          message="Die Karte wird nicht mehr abgefragt. In der Modulübersicht kannst du sie wieder einblenden."
          confirmLabel="Ausblenden"
          onClose={() => setConfirmHide(false)}
          onConfirm={hide}
        />
      )}
    </>
  )
}

export default function Study({ moduleId, query }) {
  const state = useModule(moduleId)
  const [includeAll, setIncludeAll] = useState(Boolean(query.all))
  const options = {
    mode: query.mode ?? 'all',
    chapter: query.chapter,
    tag: query.tag,
    includeAll,
  }

  const restart = () => {
    setIncludeAll(true)
    state.reload()
  }

  return (
    <main className="mx-auto max-w-2xl">
      <LoadState state={state}>
        {(data) => <Session key={data.loadId} data={data} options={options} onRestart={restart} />}
      </LoadState>
    </main>
  )
}
