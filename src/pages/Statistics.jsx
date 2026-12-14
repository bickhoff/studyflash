import { useCallback, useState } from 'react'
import BarChart from '../components/BarChart.jsx'
import { Button, LoadState, PageHeader, Panel, Stat } from '../components/ui.jsx'
import { href } from '../lib/router.js'
import { TAGS } from '../lib/scheduler.js'
import { computeStats } from '../lib/stats.js'
import { useAsync } from '../lib/useAsync.js'
import { useSession } from '../session/sessionContext.js'

const RANGES = [
  [7, '7 Tage'],
  [30, '30 Tage'],
  [90, '90 Tage'],
]

const shortDate = (day) => `${day.slice(8)}.${day.slice(5, 7)}.`

function TagDistribution({ tags, total }) {
  return (
    <figure>
      <figcaption className="mb-3 font-semibold">Karten nach Schwierigkeit</figcaption>
      <ul className="space-y-3">
        {Object.entries(TAGS).map(([tag, { label, color }]) => (
          <li key={tag} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
            <span>{label}</span>
            <span className="h-3 rounded bg-white/10">
              <span
                className="block h-full rounded"
                style={{ width: `${total ? (tags[tag] / total) * 100 : 0}%`, backgroundColor: color }}
              />
            </span>
            <span className="text-right tabular-nums">{tags[tag]}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

function Dashboard({ data }) {
  const [days, setDays] = useState(7)
  const stats = computeStats(data, { days })
  const series = (key) => stats.activity.map((d) => ({ label: shortDate(d.date), value: d[key] }))

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Karten gesamt" value={stats.totalCards} />
        <Stat label="Heute wiederholt" value={stats.reviewsToday} />
        <Stat label="Tage in Folge" value={stats.streak} />
        <Stat
          label={`Trefferquote, ${days} Tage`}
          value={stats.accuracy === null ? '–' : `${stats.accuracy} %`}
        />
      </div>

      <div className="my-4 flex gap-2" role="group" aria-label="Zeitraum">
        {RANGES.map(([value, label]) => (
          <Button
            key={value}
            variant={days === value ? 'primary' : 'glass'}
            aria-pressed={days === value}
            onClick={() => setDays(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="p-5">
          <BarChart title="Wiederholungen pro Tag" data={series('reviews')} />
        </Panel>
        <Panel className="p-5">
          <BarChart
            title="Trefferquote pro Tag"
            data={series('accuracy')}
            max={100}
            unit=" %"
            empty="keine Wiederholungen"
          />
        </Panel>
        <Panel className="p-5">
          <TagDistribution tags={stats.tags} total={stats.totalCards} />
        </Panel>
        <Panel className="p-5">
          <BarChart
            title="Fällig in den nächsten 14 Tagen"
            data={stats.forecast.map((d) => ({ label: shortDate(d.date), value: d.count }))}
          />
        </Panel>
      </div>
    </>
  )
}

export default function Statistics() {
  const { store } = useSession()

  const load = useCallback(async () => {
    const [modules, progress, studyDays] = await Promise.all([
      store.listModules(),
      store.getProgress(),
      store.getStudyDays(),
    ])
    const totalCards = modules.reduce((sum, module) => sum + module.cardCount, 0)
    return { totalCards, progress, studyDays }
  }, [store])

  const state = useAsync(load)

  return (
    <main>
      <PageHeader title="Statistik" back={href('/')} />
      <LoadState state={state}>{(data) => <Dashboard data={data} />}</LoadState>
    </main>
  )
}
