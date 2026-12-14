import { Button, Panel } from './ui.jsx'

export default function SessionSummary({
  total,
  ratings,
  answers,
  overview,
  followingChapter,
  onNextChapter,
  onRestart,
}) {
  const counts = [...ratings.values()]

  return (
    <Panel className="p-8 text-center">
      <h2 className="text-2xl font-bold">
        {total === 0 ? 'Für heute ist nichts fällig' : 'Runde geschafft!'}
      </h2>

      {counts.length > 0 && (
        <dl className="my-6 grid grid-cols-4 gap-2">
          {answers.map(({ rating, label }) => (
            <div key={rating} className="rounded-xl bg-black/25 p-3">
              <dd className="text-2xl font-semibold">
                {counts.filter((value) => value === rating).length}
              </dd>
              <dt className="text-xs text-white/70">{label}</dt>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {followingChapter && (
          <Button variant="primary" onClick={onNextChapter}>
            Weiter mit „{followingChapter}“ (Leertaste)
          </Button>
        )}
        <Button onClick={onRestart}>{total === 0 ? 'Trotzdem wiederholen' : 'Noch eine Runde'}</Button>
        <a className="btn btn-glass" href={overview}>
          Zur Übersicht
        </a>
      </div>
    </Panel>
  )
}
